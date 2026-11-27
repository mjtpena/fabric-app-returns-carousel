import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type ReturnCategory = 'toys' | 'electronics' | 'apparel' | 'home' | 'seasonal' | 'food-gift';
export type ReturnReason = 'changed-mind' | 'defective' | 'damaged-in-transit' | 'wrong-item' | 'not-as-described';
export type ReturnGrade = 'A' | 'B' | 'C' | 'D';
export type ReturnStatus = 'received' | 'graded' | 'dispositioned' | 'closed';
export type DispositionKind = 'restock' | 'refurbish' | 'liquidate' | 'donate' | 'recycle' | 'scrap';

export const RETURN_CATEGORIES: ReturnCategory[] = ['toys', 'electronics', 'apparel', 'home', 'seasonal', 'food-gift'];

export const CATEGORY_LABELS: Record<ReturnCategory, string> = {
  toys: 'Toys',
  electronics: 'Electronics',
  apparel: 'Apparel',
  home: 'Home',
  seasonal: 'Seasonal',
  'food-gift': 'Food gift',
};

export const REASON_LABELS: Record<ReturnReason, string> = {
  'changed-mind': 'Changed mind',
  defective: 'Defective',
  'damaged-in-transit': 'Damaged in transit',
  'wrong-item': 'Wrong item',
  'not-as-described': 'Not as described',
};

export const DISPOSITION_LABELS: Record<DispositionKind, string> = {
  restock: 'Restock',
  refurbish: 'Refurbish',
  liquidate: 'Liquidate',
  donate: 'Donate',
  recycle: 'Recycle',
  scrap: 'Scrap',
};

export const limits = {
  rmaRef: { min: 1, max: 30 },
  sku: { min: 1, max: 30 },
  name: { min: 1, max: 80 },
  buyer: { min: 1, max: 80 },
  overrideReason: { min: 1, max: 300 },
  note: { min: 1, max: 200 },
} as const;

export interface ReturnItem {
  id: string;
  rmaRef: string;
  sku: string;
  name: string;
  category: ReturnCategory;
  unitCost: number;
  originalPrice: number;
  reason: ReturnReason;
  sealed: boolean;
  receivedAt: string;
  grade: ReturnGrade | null;
  gradedBy: string | null;
  status: ReturnStatus;
  disposition: DispositionKind | null;
  recovered: number | null;
  dispositionedBy: string | null;
  approvedBy: string | null;
  overrideReason: string | null;
}

export interface Bid {
  id: string;
  category: ReturnCategory;
  buyer: string;
  centsOnDollar: number;
  validUntil: string;
  createdBy: string;
}

export interface DispositionLog {
  id: string;
  returnItemId: string;
  at: string;
  bySub: string;
  fromStatus: ReturnStatus;
  toStatus: ReturnStatus;
  note: string | null;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  ReturnItem: ReturnItem;
  Bid: Bid;
  DispositionLog: DispositionLog;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  ReturnItem: {
    name: 'ReturnItem',
    fields: {
      id: 'uuid',
      rmaRef: 'text',
      sku: 'text',
      name: 'text',
      category: 'text',
      unitCost: 'decimal',
      originalPrice: 'decimal',
      reason: 'text',
      sealed: 'bool',
      receivedAt: 'date',
      grade: 'text',
      gradedBy: 'text',
      status: 'text',
      disposition: 'text',
      recovered: 'decimal',
      dispositionedBy: 'text',
      approvedBy: 'text',
      overrideReason: 'text',
    },
  },
  Bid: {
    name: 'Bid',
    fields: {
      id: 'uuid',
      category: 'text',
      buyer: 'text',
      centsOnDollar: 'decimal',
      validUntil: 'date',
      createdBy: 'text',
    },
  },
  DispositionLog: {
    name: 'DispositionLog',
    fields: {
      id: 'uuid',
      returnItemId: 'uuid',
      at: 'date',
      bySub: 'text',
      fromStatus: 'text',
      toStatus: 'text',
      note: 'text',
    },
  },
};
