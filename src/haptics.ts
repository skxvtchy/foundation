import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

// Builds made before expo-haptics was added have no native module: taps then just stay silent.
type HapticsModule = typeof import('expo-haptics');
const Haptics: HapticsModule | null =
  Platform.OS !== 'web' && requireOptionalNativeModule('ExpoHaptics')
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('expo-haptics') as HapticsModule)
    : null;

/** A small tap: light for everyday buttons, medium for the main action on a screen. */
export function tap(strength: 'light' | 'medium' = 'light') {
  if (!Haptics) return;
  const style = strength === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light;
  Haptics.impactAsync(style).catch(() => {});
}
