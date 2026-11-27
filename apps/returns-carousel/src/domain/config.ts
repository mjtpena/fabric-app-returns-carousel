import type { ReturnCategory, ReturnGrade } from '../model';

/** Grade price multipliers (Rule 1). */
export const GRADE_FACTOR: Record<ReturnGrade, number> = {
  A: 0.9,
  B: 0.7,
  C: 0.45,
  D: 0.0,
};

/** Salvage parts recovery fraction of originalPrice for Grade D (not working). */
export const GRADE_D_PARTS_FACTOR = 0.08;

/** Refurbished resale price fraction of originalPrice. */
export const REFURBISH_PRICE_FACTOR = 0.8;

/** Per-category bench handling cost ($) for restock and donate. */
export const HANDLING: Record<ReturnCategory, number> = {
  toys: 4.5,
  electronics: 7.0,
  apparel: 3.5,
  home: 5.5,
  seasonal: 4.0,
  'food-gift': 4.0,
};

/** Per-category refurbishment cost ($). */
export const REFURB_COST: Record<ReturnCategory, number> = {
  toys: 11.0,
  electronics: 24.0,
  apparel: 9.0,
  home: 14.0,
  seasonal: 10.0,
  'food-gift': 999.0, // not refurbishable
};

/** Flat pallet handling fee ($) per liquidated item. */
export const PALLET_HANDLING = 2.5;

/** Tax/charitable donation credit as a fraction of unitCost. */
export const DONATION_CREDIT = 0.3;

/** Disposal fees ($) for recycle and scrap. */
export const DISPOSAL_FEE = {
  recycle: 3.2,
  scrap: 2.0,
} as const;

/** Daily demand rate λ per category for P(sale) = 1 - exp(-λ × sellDays). */
export const DEMAND_LAMBDA: Record<ReturnCategory, number> = {
  toys: 0.06,
  electronics: 0.08,
  apparel: 0.055,
  home: 0.045,
  seasonal: 0.09,
  'food-gift': 0.07,
};

/** Default remaining sell-through window (days) before markdown for non-seasonal categories. */
export const CATEGORY_SELL_DAYS: Record<ReturnCategory, number> = {
  toys: 45,
  electronics: 60,
  apparel: 38,
  home: 55,
  seasonal: 20, // overridden by Dec 26 seasonal markdown rule
  'food-gift': 25,
};

/** Write-off (scrap/recycle) unitCost threshold ($) requiring separate manager approval. */
export const WRITE_OFF_LIMIT = 150;

/** Daily holding cost rate (0.1% of unitCost per day) for ungraded or undispositioned returns. */
export const HOLDING_RATE_PER_DAY = 0.001;

/** Days after which an open return is flagged as aged. */
export const AGED_DAYS = 14;
