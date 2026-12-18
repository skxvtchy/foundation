import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Auto-renewable subscription product IDs. Create these exact IDs in
 * App Store Connect → your app → Subscriptions (one subscription group).
 * The first one is highlighted on the paywall.
 */
export const SUBSCRIPTION_SKUS = ['baddies.premium.yearly', 'baddies.premium.monthly'];

/**
 * The "we have a gift for you" offer shown once when someone closes the paywall: a yearly plan priced
 * about 5% below the regular yearly one. Create it in the same subscription group. The paywall reads the
 * real prices from the App Store and only shows the offer when this product exists and is cheaper.
 */
export const GIFT_SKU = 'baddies.premium.yearly.gift';

/** Every product that unlocks Premium (for restoring and syncing purchases). */
export const ALL_SKUS = [...SUBSCRIPTION_SKUS, GIFT_SKU];

/** StoreKit only exists in an iOS development or App Store build (not Expo Go, not web). */
export const iapAvailable = Platform.OS === 'ios' && requireOptionalNativeModule('ExpoIap') != null;

// Apple requires links to the terms of use and privacy policy on the paywall: see ./legal.
