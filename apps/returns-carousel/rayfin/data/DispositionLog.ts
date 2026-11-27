import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

/**
 * Append-only audit log of every status transition on a return item.
 * Row-level security restricts create to the acting user; no update or delete is permitted.
 */
@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.bySub),
})
export class DispositionLog {
  @uuid() id!: string;
  @uuid() returnItemId!: string;
  @date() at!: Date;
  @text({ min: 1, max: 255 }) bySub!: string;
  @set('received', 'graded', 'dispositioned', 'closed')
  fromStatus!: 'received' | 'graded' | 'dispositioned' | 'closed';
  @set('received', 'graded', 'dispositioned', 'closed')
  toStatus!: 'received' | 'graded' | 'dispositioned' | 'closed';
  @text({ max: 200, optional: true }) note?: string;
}
