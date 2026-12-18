import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Auto-renewable subscription product IDs. Create these exact IDs in
 * App Store Connect → your app → Subscriptions (one subscription group).
 * The first one is highlighted on the paywall.
 */
export const SUBSCRIPTION_SKUS = ['baddies.premium.yearly', 'baddies.premium.monthly'];

/** StoreKit only exists in an iOS development or App Store build (not Expo Go, not web). */
export const iapAvailable = Platform.OS === 'ios' && requireOptionalNativeModule('ExpoIap') != null;

/** Apple requires links to the terms of use (EULA) and privacy policy on the paywall. */
export const TERMS_URL =
  process.env.EXPO_PUBLIC_TERMS_URL || 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL || '';
