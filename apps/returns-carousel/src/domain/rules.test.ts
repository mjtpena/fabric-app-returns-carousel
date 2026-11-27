import { describe, expect, it } from 'vitest';

import { createMemoryStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import { defs, type Bid, type ReturnItem, type Schema } from '../model';
import { approveWriteOff } from './returns';
import { computeBinTotals, computeHoldingMetrics, computeSellDays, rankOptions } from './rules';

const BIDS: Bid[] = [
  {
    id: 'b-seas',
    category: 'seasonal',
    buyer: 'Northstar Closeouts',
    centsOnDollar: 0.34,
    validUntil: '2027-01-15T00:00:00Z',
    createdBy: 'demo-admin',
  },
  {
    id: 'b-elec',
    category: 'electronics',
    buyer: 'Circuit Salvage Co',
    centsOnDollar: 0.28,
    validUntil: '2027-01-15T00:00:00Z',
    createdBy: 'demo-admin',
  },
];

describe('Returns Carousel disposition rules', () => {
  it('AC1: a sealed grade-A seasonal item after the Dec 26 markdown date ranks liquidate first with exact numbers', () => {
    const afterMarkdown = new Date('2026-12-28T12:00:00Z');
    expect(computeSellDays('seasonal', afterMarkdown)).toBe(0);

    const seasonalGift = {
      category: 'seasonal' as const,
      unitCost: 42,
      originalPrice: 120,
      reason: 'changed-mind' as const,
      sealed: true,
      name: 'Brass Solstice Wreath Set',
    };

    const ranked = rankOptions(seasonalGift, 'A', BIDS, afterMarkdown);
    expect(ranked.recommended.disposition).toBe('liquidate');
    // $120 * 0.34 - $2.50 pallet handling = $38.30
    expect(ranked.recommended.netValue).toBe(38.3);
    expect(ranked.recommended.formula).toContain('34¢');

    // Restock has P(sale) = 0 after Dec 26 -> -$4.00 handling
    const restock = ranked.options.find((o) => o.disposition === 'restock');
    expect(restock).toBeDefined();
    expect(restock!.netValue).toBe(-4.0);
  });

  it('AC2: opened food-gift items never offer restock or donate, in any grade', () => {
    const now = new Date('2026-12-28T12:00:00Z');
    const hamper = {
      category: 'food-gift' as const,
      unitCost: 35,
      originalPrice: 75,
      reason: 'changed-mind' as const,
      sealed: false,
      name: 'Artisan Cocoa & Truffle Hamper',
    };

    for (const grade of ['A', 'B', 'C', 'D'] as const) {
      const ranked = rankOptions(hamper, grade, BIDS, now);
      const dispositions = ranked.options.map((o) => o.disposition);
      expect(dispositions).not.toContain('restock');
      expect(dispositions).not.toContain('donate');
      expect(ranked.recommended.disposition).toBe('scrap');
    }
  });

  it('AC3: a write-off over $150 cannot be approved by the person who graded it (SoD)', async () => {
    const store = createMemoryStore<Schema>(defs);
    const managerGrader: Person = {
      id: 'p1',
      sub: 'demo-admin',
      displayName: 'Clara Vance',
      email: 'clara@example.com',
      isAdmin: true,
      createdAt: '2026-12-01T00:00:00Z',
    };
    const otherManager: Person = {
      id: 'p2',
      sub: 'demo-manager-2',
      displayName: 'Owen Reid',
      email: 'owen@example.com',
      isAdmin: true,
      createdAt: '2026-12-01T00:00:00Z',
    };

    const item = await store.repo('ReturnItem').create({
      rmaRef: 'RMA-9001',
      sku: 'EL-999',
      name: 'Espresso Machine',
      category: 'electronics',
      unitCost: 220,
      originalPrice: 399,
      reason: 'defective',
      sealed: false,
      receivedAt: '2026-12-20T00:00:00Z',
      grade: 'D',
      gradedBy: managerGrader.sub,
      status: 'graded',
      disposition: 'recycle',
      recovered: 28.72,
      dispositionedBy: null,
      approvedBy: null,
      overrideReason: null,
    });

    await expect(approveWriteOff(store, managerGrader, item.id)).rejects.toThrow(/cannot be approved by the person who graded it/i);
    const approved = await approveWriteOff(store, otherManager, item.id);
    expect(approved.status).toBe('dispositioned');
    expect(approved.approvedBy).toBe(otherManager.sub);
  });

  it('AC4 & AC5: ranking is deterministic for fixed ctx.now, lists surviving options, and chute totals match recovery totals', () => {
    const fixedNow = new Date('2026-12-28T12:00:00Z');
    const elecDefective = {
      category: 'electronics' as const,
      unitCost: 90,
      originalPrice: 180,
      reason: 'defective' as const,
      sealed: false,
      name: 'Wireless Studio Headphones',
    };

    const run1 = rankOptions(elecDefective, 'C', BIDS, fixedNow);
    const run2 = rankOptions(elecDefective, 'C', BIDS, fixedNow);
    expect(run1).toEqual(run2);
    // Defective electronics cannot restock
    expect(run1.options.map((o) => o.disposition)).not.toContain('restock');
    expect(run1.options.length).toBeGreaterThanOrEqual(4);

    // Chute bin totals parity
    const items: ReturnItem[] = [
      {
        id: '1', rmaRef: 'R1', sku: 'S1', name: 'A', category: 'toys', unitCost: 20, originalPrice: 50,
        reason: 'changed-mind', sealed: true, receivedAt: '2026-12-20T00:00:00Z', grade: 'A', gradedBy: 'g1',
        status: 'dispositioned', disposition: 'restock', recovered: 37.5, dispositionedBy: 'g1', approvedBy: null, overrideReason: null,
      },
      {
        id: '2', rmaRef: 'R2', sku: 'S2', name: 'B', category: 'seasonal', unitCost: 30, originalPrice: 100,
        reason: 'changed-mind', sealed: true, receivedAt: '2026-12-20T00:00:00Z', grade: 'A', gradedBy: 'g1',
        status: 'closed', disposition: 'liquidate', recovered: 31.5, dispositionedBy: 'g1', approvedBy: null, overrideReason: null,
      },
    ];
    const totals = computeBinTotals(items);
    const binSum = totals.bins.reduce((acc, b) => acc + b.recoveredTotal, 0);
    expect(binSum).toBe(totals.totalRecovered);
    expect(totals.recoveryRatePct).toBe(138);

    // Holding cost & aging > 14 days
    const aged = computeHoldingMetrics({ receivedAt: '2026-12-10T00:00:00Z', unitCost: 200, status: 'received' }, fixedNow);
    expect(aged.ageDays).toBe(18);
    expect(aged.aged).toBe(true);
    expect(aged.holdingCost).toBe(3.6);
  });
});
