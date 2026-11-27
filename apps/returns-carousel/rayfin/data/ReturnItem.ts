import { boolean, date, decimal, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

/**
 * Customer return awaiting grading, disposition, or write-off approval.
 * Grader claim, ownership, and separation-of-duties write-off approval are enforced in src/domain/returns.ts.
 */
@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update', { exclude: ['receivedAt'] })
export class ReturnItem {
  @uuid() id!: string;
  @text({ min: 1, max: 30 }) rmaRef!: string;
  @text({ min: 1, max: 30 }) sku!: string;
  @text({ min: 1, max: 80 }) name!: string;
  @set('toys', 'electronics', 'apparel', 'home', 'seasonal', 'food-gift')
  category!: 'toys' | 'electronics' | 'apparel' | 'home' | 'seasonal' | 'food-gift';
  @decimal() unitCost!: number;
  @decimal() originalPrice!: number;
  @set('changed-mind', 'defective', 'damaged-in-transit', 'wrong-item', 'not-as-described')
  reason!: 'changed-mind' | 'defective' | 'damaged-in-transit' | 'wrong-item' | 'not-as-described';
  @boolean() sealed!: boolean;
  @date() receivedAt!: Date;
  @set({ optional: true }, 'A', 'B', 'C', 'D')
  grade?: 'A' | 'B' | 'C' | 'D';
  @text({ max: 255, optional: true }) gradedBy?: string;
  @set('received', 'graded', 'dispositioned', 'closed')
  status!: 'received' | 'graded' | 'dispositioned' | 'closed';
  @set({ optional: true }, 'restock', 'refurbish', 'liquidate', 'donate', 'recycle', 'scrap')
  disposition?: 'restock' | 'refurbish' | 'liquidate' | 'donate' | 'recycle' | 'scrap';
  @decimal({ optional: true }) recovered?: number;
  @text({ max: 255, optional: true }) dispositionedBy?: string;
  @text({ max: 255, optional: true }) approvedBy?: string;
  @text({ max: 300, optional: true }) overrideReason?: string;
}
