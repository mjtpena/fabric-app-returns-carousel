import type { TodayItem } from '@x10/shared/ui';

import type { ReturnsSnapshot } from './returns';

export type CarouselLens = 'disposition' | 'recovery' | 'age' | 'category' | 'grader';
export type CarouselRole = 'grader' | 'lead';

export interface CarouselTodayItem extends TodayItem {
  targetLens: CarouselLens;
  itemId?: string;
  route?: string;
}

export function buildTodayItems(snapshot: ReturnsSnapshot, role: CarouselRole): CarouselTodayItem[] {
  const items: CarouselTodayItem[] = [];

  // 1. Oldest ungraded parcels (>14 days aged)
  const aged = snapshot.views.filter((v) => v.aged);
  if (aged.length > 0) {
    const oldest = aged[0];
    items.push({
      id: `aged-${oldest.item.id}`,
      title: `${aged.length} aged parcels past 14 days`,
      meta: `${oldest.item.rmaRef} (${oldest.item.name}) — ${oldest.ageDays}d on belt`,
      severity: 'bad',
      value: `${oldest.ageDays}d`,
      unit: 'oldest',
      lens: 'Age',
      targetLens: 'age',
      itemId: oldest.item.id,
    });
  }

  // 2. Write-offs awaiting manager approval
  const pendingApprovals = snapshot.views.filter((v) => v.awaitingApproval);
  if (pendingApprovals.length > 0) {
    const top = pendingApprovals[0];
    items.push({
      id: `approval-${top.item.id}`,
      title: `${pendingApprovals.length} write-offs awaiting approval`,
      meta: `${top.item.rmaRef} ($${top.item.unitCost.toFixed(0)} cost) needs separate sign-off`,
      severity: 'warn',
      value: String(pendingApprovals.length),
      unit: 'pending',
      lens: 'Disposition',
      targetLens: 'disposition',
      itemId: top.item.id,
      route: role === 'lead' ? '/approvals' : undefined,
    });
  }

  // 3. Highest-value item awaiting grade
  const highestUngraded = [...snapshot.views]
    .filter((v) => v.item.status === 'received')
    .sort((a, b) => b.item.originalPrice - a.item.originalPrice)[0];
  if (highestUngraded) {
    items.push({
      id: `highval-${highestUngraded.item.id}`,
      title: `High-value ungraded: ${highestUngraded.item.rmaRef}`,
      meta: `${highestUngraded.item.name} · $${highestUngraded.item.originalPrice.toFixed(0)} retail`,
      severity: 'info',
      value: `$${highestUngraded.item.originalPrice.toFixed(0)}`,
      unit: 'retail',
      lens: 'Net recovery',
      targetLens: 'recovery',
      itemId: highestUngraded.item.id,
    });
  }

  // 4. Salvage / liquidation lots ready to close (or expiring bid)
  const liqReady = snapshot.views.filter(
    (v) => v.item.status === 'dispositioned' && v.item.disposition === 'liquidate',
  );
  if (liqReady.length > 0) {
    const lotVal = liqReady.reduce((acc, v) => acc + (v.item.recovered ?? 0), 0);
    items.push({
      id: 'salvage-lot',
      title: `${liqReady.length} salvage parcels ready to palletise`,
      meta:
        snapshot.expiringBids.length > 0
          ? `${snapshot.expiringBids[0].buyer} bid expires within 48h`
          : `$${lotVal.toFixed(0)} estimated liquidation recovery`,
      severity: snapshot.expiringBids.length > 0 ? 'warn' : 'ok',
      value: `$${lotVal.toFixed(0)}`,
      unit: 'lot',
      lens: 'Category',
      targetLens: 'category',
      route: '/pallets',
    });
  }

  // 5. Margin lost to holding delay
  items.push({
    id: 'holding-loss',
    title: `$${snapshot.totalHoldingCost.toFixed(2)} margin lost to delay`,
    meta: `0.1%/day accrued across open returns · ${snapshot.recoveryRatePct}% recovery rate`,
    severity: snapshot.totalHoldingCost > 25 ? 'warn' : 'ok',
    value: `${snapshot.recoveryRatePct}%`,
    unit: 'recovery',
    lens: 'Net recovery',
    targetLens: 'recovery',
    route: '/ledger',
  });

  return items.slice(0, 5);
}
