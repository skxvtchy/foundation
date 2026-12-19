import { Category } from './data/products';
import { addMonths, daysBetween, today } from './dates';

/**
 * Typical period-after-opening (PAO) in months, by category.
 * Conservative defaults; the jar symbol on the product (e.g. "12M") wins if it differs.
 */
export const SHELF_LIFE_MONTHS: Record<Category, number> = {
  cleanser: 12, moisturizer: 12, sunscreen: 12, primer: 12,
  foundation: 12, concealer: 12, powder: 24, setting: 12,
  brows: 24, eyeshadow: 24, eyeliner: 6, mascara: 3,
  blush: 24, bronzer: 24, lips: 12, other: 12,
};

export type ExpiryStatus = 'fresh' | 'soon' | 'expired';

export type ExpiryInfo = {
  opened: string;
  expires: string;
  daysLeft: number; // negative once expired
  status: ExpiryStatus;
};

/** How many days before expiry a product counts as "expiring soon". */
export function warnDaysFor(category: Category): number {
  // 30 days, or sooner for short-lived products like mascara.
  return Math.min(30, Math.round(SHELF_LIFE_MONTHS[category] * 30 * 0.25));
}

export function expiryInfo(opened: string, category: Category, now = today()): ExpiryInfo {
  const months = SHELF_LIFE_MONTHS[category];
  const expires = addMonths(opened, months);
  const daysLeft = daysBetween(now, expires);
  const warnDays = warnDaysFor(category);
  const status: ExpiryStatus = daysLeft < 0 ? 'expired' : daysLeft <= warnDays ? 'soon' : 'fresh';
  return { opened, expires, daysLeft, status };
}

export function expiryLabel(info: ExpiryInfo): string {
  const { daysLeft } = info;
  if (daysLeft < 0) return `Expired ${-daysLeft} day${daysLeft === -1 ? '' : 's'} ago`;
  if (daysLeft === 0) return 'Expires today';
  if (daysLeft < 60) return `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;
  return `${Math.round(daysLeft / 30)} months left`;
}
