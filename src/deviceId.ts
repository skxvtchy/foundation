import { requireOptionalNativeModule } from 'expo';
import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';

const KEY = 'baddies.device-id';
let cached: string | null = null;

/**
 * A random ID for this phone, so invites count once per phone, not once per account.
 * On iOS it lives in the Keychain, which keeps it through deleting and reinstalling the app.
 */
export async function deviceId(): Promise<string | null> {
  if (cached) return cached;
  try {
    if (Platform.OS === 'web') {
      cached = localStorage.getItem(KEY) ?? randomUUID();
      localStorage.setItem(KEY, cached);
      return cached;
    }
    // Older builds don't have the Keychain module; importing it there shows a red error in development.
    if (!requireOptionalNativeModule('ExpoSecureStore')) return null;
    const SecureStore = await import('expo-secure-store');
    const opts = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
    cached = (await SecureStore.getItemAsync(KEY, opts)) ?? randomUUID();
    await SecureStore.setItemAsync(KEY, cached, opts);
    return cached;
  } catch {
    // Older builds without the Keychain module: no ID, so no invite credit from this phone.
    return null;
  }
}
