import type { DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type { Bid, DispositionKind, DispositionLog, ReturnCategory, ReturnGrade, ReturnItem, Schema } from '../model';
import { PermissionError, RuleError } from './errors';
import {
  computeBinTotals,
  computeHoldingMetrics,
  needsWriteOffApproval,
  rankOptions,
  type BinTotals,
  type RankResult,
} from './rules';

export interface ReturnView {
  item: ReturnItem;
  ageDays: number;
  aged: boolean;
  holdingCost: number;
  previewRank: RankResult;
  awaitingApproval: boolean;
}

export interface ReturnsSnapshot {
  items: ReturnItem[];
  bids: Bid[];
  logs: DispositionLog[];
  people: Person[];
  views: ReturnView[];
  bins: BinTotals[];
  totalDispositionedCount: number;
  totalRecovered: number;
  totalUnitCostDispositioned: number;
  recoveryRatePct: number;
  totalHoldingCost: number;
  expiringBids: Bid[];
  now: Date;
}

export async function loadReturnsSnapshot(store: DataStore<Schema>, now = new Date()): Promise<ReturnsSnapshot> {
  const [items, bids, logs, people] = await Promise.all([
    store.repo('ReturnItem').list(),
    store.repo('Bid').list(),
    store.repo('DispositionLog').list(),
    store.repo('Person').list(),
  ]);

  const views: ReturnView[] = items
    .map((item) => {
      const { ageDays, aged, holdingCost } = computeHoldingMetrics(item, now);
      const previewGrade: ReturnGrade = item.grade ?? (item.sealed ? 'A' : 'B');
      const previewRank = rankOptions(item, previewGrade, bids, now);
      const awaitingApproval =
        item.status === 'graded' &&
        Boolean(item.disposition) &&
        needsWriteOffApproval(item.unitCost, item.disposition!) &&
        !item.approvedBy;

      return {
        item,
        ageDays,
        aged,
        holdingCost,
        previewRank,
        awaitingApproval,
      };
    })
    .sort((a, b) => {
      const rankStatus = (s: ReturnItem['status']) =>
        s === 'received' ? 0 : s === 'graded' ? 1 : s === 'dispositioned' ? 2 : 3;
      if (rankStatus(a.item.status) !== rankStatus(b.item.status)) {
        return rankStatus(a.item.status) - rankStatus(b.item.status);
      }
      return b.ageDays - a.ageDays || b.item.originalPrice - a.item.originalPrice;
    });

  const totals = computeBinTotals(items);
  const totalHoldingCost = Number(views.reduce((acc, v) => acc + v.holdingCost, 0).toFixed(2));
  const nowMs = now.getTime();
  const expiringBids = bids.filter((b) => {
    const diff = new Date(b.validUntil).getTime() - nowMs;
    return diff >= 0 && diff <= 48 * 3_600_000;
  });

  return {
    items,
    bids: [...bids].sort((a, b) => a.category.localeCompare(b.category) || b.centsOnDollar - a.centsOnDollar),
    logs: [...logs].sort((a, b) => b.at.localeCompare(a.at)),
    people,
    views,
    bins: totals.bins,
    totalDispositionedCount: totals.totalDispositionedCount,
    totalRecovered: totals.totalRecovered,
    totalUnitCostDispositioned: totals.totalUnitCostDispositioned,
    recoveryRatePct: totals.recoveryRatePct,
    totalHoldingCost,
    expiringBids,
    now,
  };
}

/**
 * Grade a received return and either immediately disposition it (if no write-off approval required)
 * or route it to the manager write-off approval queue (if scrap/recycle and unitCost > $150).
 */
export async function gradeAndDispositionReturn(
  store: DataStore<Schema>,
  actor: Person,
  itemId: string,
  grade: ReturnGrade,
  chosenDisposition: DispositionKind,
  overrideReason?: string,
  now = new Date(),
): Promise<ReturnItem> {
  const [item, bids] = await Promise.all([store.repo('ReturnItem').get(itemId), store.repo('Bid').list()]);
  if (!item) throw new RuleError('Return item not found.');
  if (item.status === 'closed') throw new RuleError('Closed return cannot be re-graded.');
  if (item.gradedBy && item.gradedBy !== actor.sub && !actor.isAdmin) {
    throw new PermissionError('Another grader has already claimed this return.');
  }

  const ranked = rankOptions(item, grade, bids, now);
  const chosen = ranked.options.find((o) => o.disposition === chosenDisposition);
  if (!chosen) {
    const reason = ranked.blocked.find((b) => b.disposition === chosenDisposition)?.reason ?? 'Not permitted by safety rules';
    throw new RuleError(`Disposition "${chosenDisposition}" is blocked: ${reason}.`);
  }

  const requiresApproval = needsWriteOffApproval(item.unitCost, chosenDisposition);
  const nextStatus = requiresApproval ? 'graded' : 'dispositioned';
  const nowIso = now.toISOString();

  const updated = await store.repo('ReturnItem').update(itemId, {
    grade,
    gradedBy: item.gradedBy ?? actor.sub,
    status: nextStatus,
    disposition: chosenDisposition,
    recovered: chosen.netValue,
    dispositionedBy: requiresApproval ? null : actor.sub,
    overrideReason: overrideReason?.trim() ? overrideReason.trim() : null,
  });

  await store.repo('DispositionLog').create({
    returnItemId: itemId,
    at: nowIso,
    bySub: actor.sub,
    fromStatus: item.status,
    toStatus: nextStatus,
    note: requiresApproval
      ? `Graded ${grade} → ${chosenDisposition} (write-off >$150 awaiting manager approval)`
      : `Graded ${grade} → ${chosenDisposition} ($${chosen.netValue.toFixed(2)} net)`,
  });

  return updated;
}

/**
 * Rule 4 (AC3): Approve a write-off over $150. Must be an admin/manager AND NOT the person who graded it.
 */
export async function approveWriteOff(
  store: DataStore<Schema>,
  actor: Person,
  itemId: string,
  now = new Date(),
): Promise<ReturnItem> {
  if (!actor.isAdmin) {
    throw new PermissionError('Only a returns manager can approve write-offs over $150.');
  }
  const item = await store.repo('ReturnItem').get(itemId);
  if (!item) throw new RuleError('Return item not found.');
  if (!item.disposition || !needsWriteOffApproval(item.unitCost, item.disposition)) {
    throw new RuleError('This item does not require write-off approval.');
  }
  if (item.gradedBy === actor.sub) {
    throw new PermissionError('Separation of duties: a write-off over $150 cannot be approved by the person who graded it.');
  }

  const updated = await store.repo('ReturnItem').update(itemId, {
    status: 'dispositioned',
    approvedBy: actor.sub,
    dispositionedBy: actor.sub,
  });

  await store.repo('DispositionLog').create({
    returnItemId: itemId,
    at: now.toISOString(),
    bySub: actor.sub,
    fromStatus: item.status,
    toStatus: 'dispositioned',
    note: `Write-off approved (${item.disposition}, unit cost $${item.unitCost.toFixed(2)})`,
  });

  return updated;
}

/** Close a liquidation pallet lot for a category. */
export async function closeLiquidationPallet(
  store: DataStore<Schema>,
  actor: Person,
  category: ReturnCategory,
  now = new Date(),
): Promise<number> {
  const items = await store.repo('ReturnItem').list();
  const eligible = items.filter(
    (i) => i.category === category && i.status === 'dispositioned' && i.disposition === 'liquidate',
  );
  if (eligible.length === 0) throw new RuleError(`No open liquidation items in ${category}.`);

  const nowIso = now.toISOString();
  for (const item of eligible) {
    await store.repo('ReturnItem').update(item.id, { status: 'closed' });
    await store.repo('DispositionLog').create({
      returnItemId: item.id,
      at: nowIso,
      bySub: actor.sub,
      fromStatus: 'dispositioned',
      toStatus: 'closed',
      note: `Closed on ${category} liquidation pallet`,
    });
  }
  return eligible.length;
}

/** Admin: create a new liquidation buyer bid. */
export async function createBid(
  store: DataStore<Schema>,
  actor: Person,
  input: { category: ReturnCategory; buyer: string; centsOnDollar: number; validUntil: string },
): Promise<Bid> {
  if (!actor.isAdmin) throw new PermissionError('Only a returns manager can manage liquidation bids.');
  if (!input.buyer.trim()) throw new RuleError('Buyer name is required.');
  if (input.centsOnDollar <= 0 || input.centsOnDollar > 1) {
    throw new RuleError('Bid cents on the dollar must be between 0.01 and 1.00.');
  }
  return store.repo('Bid').create({
    category: input.category,
    buyer: input.buyer.trim(),
    centsOnDollar: Number(input.centsOnDollar.toFixed(2)),
    validUntil: input.validUntil,
    createdBy: actor.sub,
  });
}

/** Intake a new customer return onto the carousel (used by smoke tests and receiving bench). */
export async function receiveReturnItem(
  store: DataStore<Schema>,
  actor: Person,
  input: Pick<ReturnItem, 'rmaRef' | 'sku' | 'name' | 'category' | 'unitCost' | 'originalPrice' | 'reason' | 'sealed'>,
  now = new Date(),
): Promise<ReturnItem> {
  if (!input.rmaRef.trim() || !input.name.trim()) throw new RuleError('RMA ref and item name are required.');
  const created = await store.repo('ReturnItem').create({
    ...input,
    rmaRef: input.rmaRef.trim().toUpperCase(),
    sku: input.sku.trim().toUpperCase(),
    name: input.name.trim(),
    receivedAt: now.toISOString(),
    grade: null,
    gradedBy: null,
    status: 'received',
    disposition: null,
    recovered: null,
    dispositionedBy: null,
    approvedBy: null,
    overrideReason: null,
  });
  await store.repo('DispositionLog').create({
    returnItemId: created.id,
    at: now.toISOString(),
    bySub: actor.sub,
    fromStatus: 'received',
    toStatus: 'received',
    note: 'Received onto sorting carousel',
  });
  return created;
}
