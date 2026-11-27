import { date, decimal, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

/**
 * Standing liquidation buyer bid for a category.
 * Admin-only writes are enforced in src/domain/returns.ts (documented in README Known limits).
 */
@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class Bid {
  @uuid() id!: string;
  @set('toys', 'electronics', 'apparel', 'home', 'seasonal', 'food-gift')
  category!: 'toys' | 'electronics' | 'apparel' | 'home' | 'seasonal' | 'food-gift';
  @text({ min: 1, max: 80 }) buyer!: string;
  @decimal() centsOnDollar!: number;
  @date() validUntil!: Date;
  @text({ min: 1, max: 255 }) createdBy!: string;
}
