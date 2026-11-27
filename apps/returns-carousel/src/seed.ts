import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import { rankOptions } from './domain/rules';
import type { Bid, ReturnCategory, ReturnGrade, ReturnReason, Schema } from './model';

function createRng(seedValue: number) {
  let s = seedValue >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const CATALOG: Array<{
  category: ReturnCategory;
  prefix: string;
  names: string[];
  costRange: [number, number];
  markup: number;
}> = [
  {
    category: 'toys',
    prefix: 'TOY',
    names: ['Wooden Train Set', 'Clockwork Music Box', 'Plush Reindeer Pair', 'Magnetic Tile Kit', 'Balsa Glider Pack'],
    costRange: [18, 65],
    markup: 2.3,
  },
  {
    category: 'electronics',
    prefix: 'ELC',
    names: ['Bluetooth Turntable', 'Noise-Cancelling Headphones', 'Smart Coffee Scale', 'Cordless Battery Lantern', 'Pocket Projector'],
    costRange: [45, 240],
    markup: 1.9,
  },
  {
    category: 'apparel',
    prefix: 'APP',
    names: ['Merino Cable Sweater', 'Cashmere Scarf', 'Waxed Canvas Parka', 'Lambswool Mittens', 'Flannel Lounge Set'],
    costRange: [24, 110],
    markup: 2.4,
  },
  {
    category: 'home',
    prefix: 'HOM',
    names: ['Cast Iron Dutch Oven', 'Stoneware Pitcher', 'Linen Tablecloth', 'Copper Kettle', 'Beeswax Taper Trio'],
    costRange: [22, 130],
    markup: 2.2,
  },
  {
    category: 'seasonal',
    prefix: 'SEA',
    names: ['Brass Solstice Wreath', 'Glass Bauble Box', 'Velvet Tree Skirt', 'Cedar Garland Set', 'Advent Candle Holder'],
    costRange: [16, 70],
    markup: 2.5,
  },
  {
    category: 'food-gift',
    prefix: 'FOD',
    names: ['Spiced Cocoa Hamper', 'Truffle & Shortbread Tin', 'Mulled Cider Gift Crate', 'Artisan Honey Trio', 'Panettone Gift Box'],
    costRange: [15, 55],
    markup: 2.1,
  },
];

const REASONS: ReturnReason[] = ['changed-mind', 'defective', 'damaged-in-transit', 'wrong-item', 'not-as-described'];
const GRADERS = ['demo-grader-1', 'demo-grader-2', 'demo-admin'];

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const rng = createRng(3032026);
  // Anchor post-Christmas reference date if ctx.now is before Dec 27, or use ctx.now directly
  const now = ctx.now;
  const nowMs = now.getTime();
  const bidRepo = store.repo('Bid');
  const itemRepo = store.repo('ReturnItem');
  const logRepo = store.repo('DispositionLog');

  // 1. Seed 4 liquidation bids (one expiring within 48h!)
  const bids: Bid[] = [
    await bidRepo.create({
      category: 'seasonal',
      buyer: 'Northstar Closeouts',
      centsOnDollar: 0.34,
      validUntil: new Date(nowMs + 30 * 3_600_000).toISOString(), // Expiring within 48h
      createdBy: 'demo-admin',
    }),
    await bidRepo.create({
      category: 'electronics',
      buyer: 'Circuit Salvage Co',
      centsOnDollar: 0.29,
      validUntil: new Date(nowMs + 14 * 86_400_000).toISOString(),
      createdBy: 'demo-admin',
    }),
    await bidRepo.create({
      category: 'toys',
      buyer: 'Harbour Liquidators',
      centsOnDollar: 0.32,
      validUntil: new Date(nowMs + 10 * 86_400_000).toISOString(),
      createdBy: 'demo-admin',
    }),
    await bidRepo.create({
      category: 'apparel',
      buyer: 'Loom & Outlet Group',
      centsOnDollar: 0.27,
      validUntil: new Date(nowMs + 18 * 86_400_000).toISOString(),
      createdBy: 'demo-admin',
    }),
  ];

  // 2. Seed 90 returns across 6 categories:
  //    - 40 dispositioned/closed
  //    - 6 aged beyond 14 days (ungraded)
  //    - 3 write-offs over $150 awaiting manager approval (graded by demo-grader-1 so demo-admin can approve!)
  //    - 1 hero sealed seasonal item (RMA-4001) ready to grade
  //    - 1 hero opened food-gift hamper (RMA-4002) ready to grade
  for (let i = 0; i < 90; i++) {
    const rmaRef = `RMA-${4001 + i}`;
    const catGroup = CATALOG[i % CATALOG.length];
    const name = catGroup.names[Math.floor(i / CATALOG.length) % catGroup.names.length];
    const sku = `${catGroup.prefix}-${201 + i}`;

    // Hero item 0: Sealed seasonal gift awaiting grade (post-markdown liquidate showcase)
    if (i === 0) {
      const created = await itemRepo.create({
        rmaRef,
        sku: 'SEA-901',
        name: 'Brass Solstice Wreath Set',
        category: 'seasonal',
        unitCost: 44,
        originalPrice: 128,
        reason: 'changed-mind',
        sealed: true,
        receivedAt: new Date(nowMs - 3 * 86_400_000).toISOString(),
        grade: null,
        gradedBy: null,
        status: 'received',
        disposition: null,
        recovered: null,
        dispositionedBy: null,
        approvedBy: null,
        overrideReason: null,
      });
      await logRepo.create({
        returnItemId: created.id,
        at: created.receivedAt,
        bySub: 'demo-grader-1',
        fromStatus: 'received',
        toStatus: 'received',
        note: 'Received sealed seasonal return',
      });
      continue;
    }

    // Hero item 1: Opened food-gift hamper (Rule 2 safety block showcase)
    if (i === 1) {
      const created = await itemRepo.create({
        rmaRef,
        sku: 'FOD-902',
        name: 'Spiced Cocoa & Truffle Hamper',
        category: 'food-gift',
        unitCost: 32,
        originalPrice: 74,
        reason: 'changed-mind',
        sealed: false,
        receivedAt: new Date(nowMs - 2 * 86_400_000).toISOString(),
        grade: null,
        gradedBy: null,
        status: 'received',
        disposition: null,
        recovered: null,
        dispositionedBy: null,
        approvedBy: null,
        overrideReason: null,
      });
      await logRepo.create({
        returnItemId: created.id,
        at: created.receivedAt,
        bySub: 'demo-grader-1',
        fromStatus: 'received',
        toStatus: 'received',
        note: 'Received opened food-gift hamper',
      });
      continue;
    }

    // 3 write-offs > $150 awaiting manager approval (indices 2, 3, 4)
    if (i >= 2 && i <= 4) {
      const cost = 175 + (i - 2) * 35;
      const orig = Math.round(cost * 1.9);
      const disp = i === 2 ? 'recycle' : 'scrap';
      const receivedAt = new Date(nowMs - (5 + i) * 86_400_000).toISOString();
      const created = await itemRepo.create({
        rmaRef,
        sku: `ELC-WO${i}`,
        name: i === 2 ? 'Cordless Battery Lantern Pro' : i === 3 ? 'Pocket Cinema Projector' : 'Bluetooth Reference Turntable',
        category: 'electronics',
        unitCost: cost,
        originalPrice: orig,
        reason: 'damaged-in-transit',
        sealed: false,
        receivedAt,
        grade: 'D',
        gradedBy: 'demo-grader-1',
        status: 'graded',
        disposition: disp,
        recovered: disp === 'recycle' ? Number((orig * 0.08 - 3.2).toFixed(2)) : -2.0,
        dispositionedBy: null,
        approvedBy: null,
        overrideReason: null,
      });
      await logRepo.create({
        returnItemId: created.id,
        at: new Date(nowMs - 2 * 86_400_000).toISOString(),
        bySub: 'demo-grader-1',
        fromStatus: 'received',
        toStatus: 'graded',
        note: `Graded D → ${disp} (write-off >$150 awaiting manager approval)`,
      });
      continue;
    }

    // 6 aged beyond 14 days (indices 5..10, ungraded)
    const isAged = i >= 5 && i <= 10;
    const isDispositioned = i >= 50; // 40 items (indices 50..89) dispositioned/closed

    const ageDays = isAged ? 15 + (i - 5) * 2 : 1 + Math.floor(rng() * 11);
    const receivedAt = new Date(nowMs - ageDays * 86_400_000).toISOString();
    const unitCost = Number((catGroup.costRange[0] + rng() * (catGroup.costRange[1] - catGroup.costRange[0])).toFixed(2));
    const originalPrice = Number((unitCost * catGroup.markup).toFixed(2));
    const reason = REASONS[Math.floor(rng() * REASONS.length)];
    const sealed = reason === 'changed-mind' || reason === 'wrong-item' ? rng() < 0.65 : rng() < 0.15;

    if (isDispositioned) {
      const grades: ReturnGrade[] = ['A', 'B', 'C', 'D'];
      const grade: ReturnGrade = sealed ? 'A' : grades[1 + Math.floor(rng() * 3)];
      const graderSub = GRADERS[i % GRADERS.length];
      const ranked = rankOptions(
        { category: catGroup.category, unitCost, originalPrice, reason, sealed, name },
        grade,
        bids,
        now,
      );
      // Ensure ~8 dispositioned returns populate the Salvage (liquidate/donate) chute and Pallet Builder
      const liqOpt = ranked.options.find((o) => o.disposition === 'liquidate' || o.disposition === 'donate');
      const chosenOpt = i >= 62 && i < 70 && liqOpt ? liqOpt : ranked.recommended;
      const status = i >= 80 ? 'closed' : 'dispositioned';
      const created = await itemRepo.create({
        rmaRef,
        sku,
        name,
        category: catGroup.category,
        unitCost,
        originalPrice,
        reason,
        sealed,
        receivedAt,
        grade,
        gradedBy: graderSub,
        status,
        disposition: chosenOpt.disposition,
        recovered: chosenOpt.netValue,
        dispositionedBy: graderSub,
        approvedBy: ranked.requiresWriteOffApproval ? 'demo-admin' : null,
        overrideReason: null,
      });
      await logRepo.create({
        returnItemId: created.id,
        at: new Date(nowMs - Math.max(0, ageDays - 1) * 86_400_000).toISOString(),
        bySub: graderSub,
        fromStatus: 'received',
        toStatus: status,
        note: `Graded ${grade} → ${chosenOpt.disposition} ($${chosenOpt.netValue.toFixed(2)})`,
      });
    } else {
      await itemRepo.create({
        rmaRef,
        sku,
        name,
        category: catGroup.category,
        unitCost,
        originalPrice,
        reason,
        sealed,
        receivedAt,
        grade: null,
        gradedBy: null,
        status: 'received',
        disposition: null,
        recovered: null,
        dispositionedBy: null,
        approvedBy: null,
        overrideReason: null,
      });
    }
  }
}
