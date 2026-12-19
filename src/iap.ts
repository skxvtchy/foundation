import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Premium comes in three levels, each by the month or by the year. Create these exact product IDs
 * in App Store Connect → your app → Subscriptions, all in ONE subscription group (so people can
 * move between levels), ranked Max, Pro, Starter. Price each yearly plan about 30% below 12 months.
 */
export type Level = 'starter' | 'pro' | 'max';
export type Billing = 'monthly' | 'yearly';

export const LEVELS: { key: Level; name: string; scansPerWeek: number; blurb: string; sku: Record<Billing, string> }[] = [
  {
    key: 'starter', name: 'Starter', scansPerWeek: 1, blurb: 'A fresh look every week',
    sku: { monthly: 'baddies.starter.monthly', yearly: 'baddies.starter.yearly' },
  },
  {
    key: 'pro', name: 'Pro', scansPerWeek: 7, blurb: 'A new look every day',
    sku: { monthly: 'baddies.pro.monthly', yearly: 'baddies.pro.yearly' },
  },
  {
    key: 'max', name: 'Max', scansPerWeek: 30, blurb: 'Try everything, as often as you like',
    sku: { monthly: 'baddies.max.monthly', yearly: 'baddies.max.yearly' },
  },
];

/** Every subscription product, yearly first. */
export const SUBSCRIPTION_SKUS = LEVELS.flatMap((l) => [l.sku.yearly, l.sku.monthly]);

/**
 * Pay once, Pro forever: a non-consumable in-app purchase (not a subscription).
 * Create it in App Store Connect → In-App Purchases.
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
export const ALL_SKUS = [...SUBSCRIPTION_SKUS, GIFT_SKU, LIFETIME_SKU];

/** Which level a product unlocks. */
export function levelOf(productId: string): Level | null {
  if (productId === LIFETIME_SKU || productId === GIFT_SKU) return 'pro';
  return LEVELS.find((l) => l.sku.monthly === productId || l.sku.yearly === productId)?.key ?? null;
}

/** StoreKit only exists in an iOS development or App Store build (not Expo Go, not web). */
export const iapAvailable = Platform.OS === 'ios' && requireOptionalNativeModule('ExpoIap') != null;

// Apple requires links to the terms of use and privacy policy on the paywall: see ./legal.
