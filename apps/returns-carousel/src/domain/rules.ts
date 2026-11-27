import type { Bid, DispositionKind, ReturnCategory, ReturnGrade, ReturnItem } from '../model';
import {
  AGED_DAYS,
  CATEGORY_SELL_DAYS,
  DEMAND_LAMBDA,
  DISPOSAL_FEE,
  DONATION_CREDIT,
  GRADE_D_PARTS_FACTOR,
  GRADE_FACTOR,
  HANDLING,
  HOLDING_RATE_PER_DAY,
  PALLET_HANDLING,
  REFURB_COST,
  REFURBISH_PRICE_FACTOR,
  WRITE_OFF_LIMIT,
} from './config';

export type ChuteBin = 'restock' | 'refurbish' | 'salvage' | 'scrap';

export interface DispositionOption {
  disposition: DispositionKind;
  bin: ChuteBin;
  netValue: number;
  formula: string;
  parts: {
    gross: number;
    cost: number;
    pSale?: number;
    sellDays?: number;
    bidCents?: number;
    buyer?: string;
  };
}

export interface HardRuleBlock {
  disposition: DispositionKind;
  reason: string;
}

export interface RankResult {
  options: DispositionOption[];
  blocked: HardRuleBlock[];
  recommended: DispositionOption;
  requiresWriteOffApproval: boolean;
}

export interface BinTotals {
  bin: ChuteBin;
  label: string;
  count: number;
  unitCostTotal: number;
  recoveredTotal: number;
}

export function dispositionToBin(d: DispositionKind): ChuteBin {
  switch (d) {
    case 'restock':
      return 'restock';
    case 'refurbish':
      return 'refurbish';
    case 'liquidate':
    case 'donate':
      return 'salvage';
    case 'recycle':
    case 'scrap':
      return 'scrap';
  }
}

export const CHUTE_BIN_LABELS: Record<ChuteBin, string> = {
  restock: 'Restock',
  refurbish: 'Refurbish',
  salvage: 'Salvage',
  scrap: 'Scrap',
};

/**
 * Seasonal items after 26 December have sellDays = 0 until the next October (Rule 3).
 * Between Oct 1 and Dec 26 inclusive, sellDays is the days remaining until Dec 26.
 */
export function computeSellDays(category: ReturnCategory, now: Date): number {
  if (category !== 'seasonal') {
    return CATEGORY_SELL_DAYS[category];
  }
  const month = now.getUTCMonth(); // 0 = Jan, 9 = Oct, 11 = Dec
  const day = now.getUTCDate();
  if (month === 11 && day > 26) return 0;
  if (month < 9) return 0;
  const dec26 = Date.UTC(now.getUTCFullYear(), 11, 26);
  const todayUtc = Date.UTC(now.getUTCFullYear(), month, day);
  return Math.max(0, Math.round((dec26 - todayUtc) / 86_400_000));
}

export function saleProbability(category: ReturnCategory, sellDays: number): number {
  if (sellDays <= 0) return 0;
  const lambda = DEMAND_LAMBDA[category];
  return Number((1 - Math.exp(-lambda * sellDays)).toFixed(4));
}

export function findBestValidBid(category: ReturnCategory, bids: Bid[], now: Date): Bid | null {
  const nowMs = now.getTime();
  const valid = bids
    .filter((b) => b.category === category && new Date(b.validUntil).getTime() >= nowMs)
    .sort((a, b) => b.centsOnDollar - a.centsOnDollar || b.validUntil.localeCompare(a.validUntil));
  return valid[0] ?? null;
}

const BATTERY_RE = /battery|lithium|power\s*bank|cordless|scooter|drone/i;

export function isHazardousBattery(item: Pick<ReturnItem, 'category' | 'reason' | 'name'>): boolean {
  return (
    item.category === 'electronics' &&
    BATTERY_RE.test(item.name) &&
    (item.reason === 'damaged-in-transit' || item.reason === 'defective')
  );
}

/**
 * Rule 4: Write-offs (scrap or recycle) with unitCost > WRITE_OFF_LIMIT ($150) require separate manager approval.
 */
export function needsWriteOffApproval(unitCost: number, disposition: DispositionKind): boolean {
  return (disposition === 'scrap' || disposition === 'recycle') && unitCost > WRITE_OFF_LIMIT;
}

/**
 * Rules 1, 2, 3: Apply hard safety rules first, then compute deterministic net recovery
 * for every surviving option and sort highest net value first.
 */
export function rankOptions(
  item: Pick<ReturnItem, 'category' | 'unitCost' | 'originalPrice' | 'reason' | 'sealed' | 'name'>,
  grade: ReturnGrade,
  bids: Bid[],
  now: Date,
): RankResult {
  const blocked: HardRuleBlock[] = [];
  const allowed = new Set<DispositionKind>(['restock', 'refurbish', 'liquidate', 'donate', 'recycle', 'scrap']);

  const block = (d: DispositionKind, reason: string) => {
    if (allowed.delete(d)) blocked.push({ disposition: d, reason });
  };

  // Rule 2: Hard safety rules run FIRST
  if (item.category === 'food-gift' && !item.sealed) {
    block('restock', 'Opened food-gift is never restocked (food safety)');
    block('refurbish', 'Food items cannot be refurbished');
    block('liquidate', 'Opened food-gift cannot be liquidated');
    block('donate', 'Opened food-gift is never donated (food safety)');
    block('recycle', 'Opened food-gift goes to scrap disposal');
  } else if (item.category === 'food-gift') {
    block('refurbish', 'Food items cannot be refurbished');
  }

  if (isHazardousBattery(item)) {
    block('restock', 'Damaged battery item must be recycled');
    block('refurbish', 'Damaged battery item must be recycled');
    block('liquidate', 'Damaged battery item must be recycled');
    block('donate', 'Damaged battery item must be recycled');
    block('scrap', 'Damaged battery item requires e-waste recycling, not landfill scrap');
  }

  if (item.category === 'electronics' && item.reason === 'defective') {
    block('restock', 'Defective electronics cannot be restocked without refurbishing');
  }

  if (grade === 'D') {
    block('restock', 'Grade D (not working) cannot be restocked');
    block('donate', 'Grade D (not working) cannot be donated');
  }

  const sellDays = computeSellDays(item.category, now);
  const pSale = saleProbability(item.category, sellDays);
  const gradeFactor = GRADE_FACTOR[grade];
  const handling = HANDLING[item.category];
  const refurbCost = REFURB_COST[item.category];
  const bestBid = findBestValidBid(item.category, bids, now);

  const options: DispositionOption[] = [];

  if (allowed.has('restock')) {
    const gross = Number((item.originalPrice * gradeFactor * pSale).toFixed(2));
    const netValue = Number((gross - handling).toFixed(2));
    options.push({
      disposition: 'restock',
      bin: 'restock',
      netValue,
      formula: `$${item.originalPrice.toFixed(0)} × ${gradeFactor.toFixed(2)} × P(sale ${(pSale * 100).toFixed(0)}%, ${sellDays}d) − $${handling.toFixed(2)} handling`,
      parts: { gross, cost: handling, pSale, sellDays },
    });
  }

  if (allowed.has('refurbish')) {
    const gross = Number((item.originalPrice * REFURBISH_PRICE_FACTOR * pSale).toFixed(2));
    const netValue = Number((gross - refurbCost).toFixed(2));
    options.push({
      disposition: 'refurbish',
      bin: 'refurbish',
      netValue,
      formula: `$${item.originalPrice.toFixed(0)} × ${REFURBISH_PRICE_FACTOR.toFixed(2)} × P(sale ${(pSale * 100).toFixed(0)}%, ${sellDays}d) − $${refurbCost.toFixed(2)} refurb`,
      parts: { gross, cost: refurbCost, pSale, sellDays },
    });
  }

  if (allowed.has('liquidate') && bestBid) {
    const cents = grade === 'D' ? Math.min(bestBid.centsOnDollar, GRADE_D_PARTS_FACTOR) : bestBid.centsOnDollar;
    const gross = Number((item.originalPrice * cents).toFixed(2));
    const netValue = Number((gross - PALLET_HANDLING).toFixed(2));
    options.push({
      disposition: 'liquidate',
      bin: 'salvage',
      netValue,
      formula: `$${item.originalPrice.toFixed(0)} × ${(cents * 100).toFixed(0)}¢ (${bestBid.buyer}) − $${PALLET_HANDLING.toFixed(2)} pallet`,
      parts: { gross, cost: PALLET_HANDLING, bidCents: cents, buyer: bestBid.buyer },
    });
  } else if (allowed.has('liquidate') && !bestBid) {
    blocked.push({ disposition: 'liquidate', reason: 'No active liquidation bid for this category' });
  }

  if (allowed.has('donate')) {
    const gross = Number((item.unitCost * DONATION_CREDIT).toFixed(2));
    const netValue = Number((gross - handling).toFixed(2));
    options.push({
      disposition: 'donate',
      bin: 'salvage',
      netValue,
      formula: `$${item.unitCost.toFixed(0)} cost × ${(DONATION_CREDIT * 100).toFixed(0)}% credit − $${handling.toFixed(2)} handling`,
      parts: { gross, cost: handling },
    });
  }

  if (allowed.has('recycle')) {
    const partsGross = grade === 'D' ? Number((item.originalPrice * GRADE_D_PARTS_FACTOR).toFixed(2)) : 0;
    const netValue = Number((partsGross - DISPOSAL_FEE.recycle).toFixed(2));
    options.push({
      disposition: 'recycle',
      bin: 'scrap',
      netValue,
      formula:
        partsGross > 0
          ? `$${partsGross.toFixed(2)} parts (8%) − $${DISPOSAL_FEE.recycle.toFixed(2)} recycle fee`
          : `−$${DISPOSAL_FEE.recycle.toFixed(2)} recycling fee`,
      parts: { gross: partsGross, cost: DISPOSAL_FEE.recycle },
    });
  }

  if (allowed.has('scrap')) {
    const netValue = Number((-DISPOSAL_FEE.scrap).toFixed(2));
    options.push({
      disposition: 'scrap',
      bin: 'scrap',
      netValue,
      formula: `−$${DISPOSAL_FEE.scrap.toFixed(2)} scrap disposal fee`,
      parts: { gross: 0, cost: DISPOSAL_FEE.scrap },
    });
  }

  // Deterministic sort: highest net value first, then stable disposition order
  const orderRank: Record<DispositionKind, number> = {
    restock: 0,
    refurbish: 1,
    liquidate: 2,
    donate: 3,
    recycle: 4,
    scrap: 5,
  };
  options.sort((a, b) => b.netValue - a.netValue || orderRank[a.disposition] - orderRank[b.disposition]);

  const recommended = options[0];
  return {
    options,
    blocked,
    recommended,
    requiresWriteOffApproval: needsWriteOffApproval(item.unitCost, recommended.disposition),
  };
}

/**
 * Rule 5: Age in whole days, aged flag (>14d), and accrued holding cost (0.1% of unitCost/day for open items).
 */
export function computeHoldingMetrics(
  item: Pick<ReturnItem, 'receivedAt' | 'unitCost' | 'status'>,
  now: Date,
): { ageDays: number; aged: boolean; holdingCost: number } {
  const ageDays = Math.max(0, Math.floor((now.getTime() - new Date(item.receivedAt).getTime()) / 86_400_000));
  const isOpen = item.status === 'received' || item.status === 'graded';
  const holdingCost = isOpen ? Number((item.unitCost * HOLDING_RATE_PER_DAY * ageDays).toFixed(2)) : 0;
  return {
    ageDays,
    aged: isOpen && ageDays > AGED_DAYS,
    holdingCost,
  };
}

/**
 * Aggregate chute bin totals across all dispositioned/closed items so the carousel chute,
 * recovery ledger, and list view share one single source of truth (AC4).
 */
export function computeBinTotals(items: ReturnItem[]): {
  bins: BinTotals[];
  totalDispositionedCount: number;
  totalRecovered: number;
  totalUnitCostDispositioned: number;
  recoveryRatePct: number;
} {
  const map: Record<ChuteBin, BinTotals> = {
    restock: { bin: 'restock', label: 'Restock', count: 0, unitCostTotal: 0, recoveredTotal: 0 },
    refurbish: { bin: 'refurbish', label: 'Refurbish', count: 0, unitCostTotal: 0, recoveredTotal: 0 },
    salvage: { bin: 'salvage', label: 'Salvage', count: 0, unitCostTotal: 0, recoveredTotal: 0 },
    scrap: { bin: 'scrap', label: 'Scrap', count: 0, unitCostTotal: 0, recoveredTotal: 0 },
  };

  let totalDispositionedCount = 0;
  let totalRecovered = 0;
  let totalUnitCostDispositioned = 0;

  for (const item of items) {
    if ((item.status === 'dispositioned' || item.status === 'closed') && item.disposition) {
      const bin = dispositionToBin(item.disposition);
      const rec = item.recovered ?? 0;
      map[bin].count += 1;
      map[bin].unitCostTotal = Number((map[bin].unitCostTotal + item.unitCost).toFixed(2));
      map[bin].recoveredTotal = Number((map[bin].recoveredTotal + rec).toFixed(2));
      totalDispositionedCount += 1;
      totalRecovered += rec;
      totalUnitCostDispositioned += item.unitCost;
    }
  }

  totalRecovered = Number(totalRecovered.toFixed(2));
  totalUnitCostDispositioned = Number(totalUnitCostDispositioned.toFixed(2));
  const recoveryRatePct =
    totalUnitCostDispositioned > 0 ? Number(((totalRecovered / totalUnitCostDispositioned) * 100).toFixed(1)) : 0;

  return {
    bins: [map.restock, map.refurbish, map.salvage, map.scrap],
    totalDispositionedCount,
    totalRecovered,
    totalUnitCostDispositioned,
    recoveryRatePct,
  };
}
