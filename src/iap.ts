import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Two paid levels, each by the month or by the year, all with a free trial. Free has no Glam scans.
 * Product IDs match the plan names:
 *   Plus: baddies.plus.monthly ($9.99) / baddies.plus.yearly ($83.99, 30% off): 3 scans a week
 *   Pro:  baddies.pro.monthly ($19.99) / baddies.pro.yearly ($167.99, 30% off): 7 scans a week
 * All in ONE subscription group, ranked Pro above Plus, each with a 1-week free intro offer.
 * Keep scansPerWeek in step with weeklyFor in supabase/functions/tryon/index.ts.
 */
export type Level = 'premium' | 'pro';
export type Billing = 'monthly' | 'yearly';

export const LEVELS: { key: Level; name: string; scansPerWeek: number; blurb: string; sku: Record<Billing, string> }[] = [
  {
    key: 'premium', name: 'Plus', scansPerWeek: 3, blurb: '3 scans a week',
    sku: { monthly: 'baddies.plus.monthly', yearly: 'baddies.plus.yearly' },
  },
  {
    key: 'pro', name: 'Pro', scansPerWeek: 7, blurb: 'A scan every day',
    sku: { monthly: 'baddies.pro.monthly', yearly: 'baddies.pro.yearly' },
  },
];

/** Every subscription product on sale, yearly first. */
export const SUBSCRIPTION_SKUS = LEVELS.flatMap((l) => [l.sku.yearly, l.sku.monthly]);

/** No longer sold, still honoured for anyone who bought them. Starter: 1 scan a week. Max: the old IDs for Pro. */
const LEGACY_SKUS = ['baddies.starter.monthly', 'baddies.starter.yearly'];
const LEGACY_PRO_SKUS = ['baddies.max.monthly', 'baddies.max.yearly'];

/**
 * Pay once, Pro forever: a non-consumable in-app purchase. No longer offered on the paywall (it can't
 * have a free trial), but still honoured for anyone who bought it.
 */
export const LIFETIME_SKU = 'baddies.lifetime';
export const LIFETIME_LEVEL: Level = 'pro';

/**
 * The "we have a gift for you" offer shown once when someone closes the paywall: Pro yearly at a
 * one-time discount. Create it in the same subscription group. The paywall only shows it when this
 * product exists and really is cheaper than regular Pro yearly.
 */
export const GIFT_SKU = 'baddies.pro.yearly.gift';

/** Every product that unlocks Premium (for restoring and syncing purchases). */
export const ALL_SKUS = [...SUBSCRIPTION_SKUS, GIFT_SKU, LIFETIME_SKU, ...LEGACY_SKUS, ...LEGACY_PRO_SKUS];

/** Which level a product unlocks. */
export function levelOf(productId: string): Level | null {
  if (productId === LIFETIME_SKU) return LIFETIME_LEVEL;
  if (productId === GIFT_SKU || LEGACY_PRO_SKUS.includes(productId)) return 'pro';
  if (LEGACY_SKUS.includes(productId)) return 'premium';
  return LEVELS.find((l) => l.sku.monthly === productId || l.sku.yearly === productId)?.key ?? null;
}

/** StoreKit only exists in an iOS development or App Store build (not Expo Go, not web). */
export const iapAvailable = Platform.OS === 'ios' && requireOptionalNativeModule('ExpoIap') != null;

// Apple requires links to the terms of use and privacy policy on the paywall: see ./legal.
