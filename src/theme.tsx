import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo } from 'react';
import { Appearance, StyleSheet } from 'react-native';

const lightColors = {
  bg: '#FFFFFF',
  card: '#FFFFFF',
  ink: '#0D0D0D',
  muted: '#767676',
  /** Brand accent: soft bright pink, used sparingly (selected states, links, the plan card). */
  rose: '#E5508A',
  /** Blush. */
  roseSoft: '#FCE9F1',
  /** Very light rose wash behind a selected plan / premium column. */
  roseTint: '#FFF6F9',
  peach: '#F6ECE6',
  line: '#EEEEEE',
  good: '#4E8A6C',
  goodSoft: '#E5F0EA',
  bad: '#B9434E',
  badSoft: '#F8E6E8',
  /** Amber text for "expiring soon" badges. */
  warn: '#A8592F',
  /** Pale gold behind earned badges. */
  gold: '#F8ECC9',
  /** Pink used by bar and heatmap fills. */
  chart: '#F4AECA',
  /** iOS-style grouped background: white cards sit on it without borders. */
  grouped: '#FFFFFF',
  /** Neutral fill for pills, segmented controls, inputs and pressed rows. */
  fill: '#F3F3F3',
  /** Border of an unchecked checkbox / radio. */
  control: '#D4D4D4',
  /** Background of a disabled primary button. */
  disabled: '#D0D0D0',
  /** Hairline separators and the tertiary label tone (chevrons, empty states). */
  separator: 'rgba(0,0,0,0.10)',
  tertiary: '#B3B3B3',
  /** Frosted surface of floating glass buttons. */
  glass: 'rgba(255,255,255,0.7)',
  glassBorder: 'rgba(255,255,255,0.9)',
  /** Dark surface under white text (primary buttons, selected pills, stat cards). */
  inverse: '#0D0D0D',
  /** Shadow tint. */
  shadow: '#000000',
};

export type Palette = typeof lightColors;
export type ColorScheme = 'light' | 'dark';
export type AppearancePreference = 'system' | ColorScheme;

const darkColors: Palette = {
  bg: '#141012',
  card: '#221A1E',
  ink: '#F6ECEF',
  muted: '#A8959C',
  rose: '#F06A9C',
  roseSoft: '#45202D',
  roseTint: '#2C1820',
  peach: '#3B2A21',
  line: '#3A2C32',
  good: '#4CC08A',
  goodSoft: '#173226',
  bad: '#EA6770',
  badSoft: '#3D1C21',
  warn: '#E89A6E',
  gold: '#4A3C17',
  chart: '#B65A79',
  grouped: '#0E0A0C',
  fill: '#2E2428',
  control: '#5A4A51',
  disabled: '#4A3E43',
  separator: 'rgba(246,236,239,0.14)',
  tertiary: '#6F5F66',
  glass: 'rgba(40,30,35,0.62)',
  glassBorder: 'rgba(255,255,255,0.14)',
  inverse: '#5B4450',
  shadow: '#000000',
};

export const palettes: Record<ColorScheme, Palette> = { light: lightColors, dark: darkColors };

export const radius = 16;

/** Script face for the Baddies wordmark (loaded in src/app/_layout.tsx). */
export const scriptFont = 'Pacifico_400Regular';

type ThemeValue = {
  scheme: ColorScheme;
  colors: Palette;
  /** What the person picked in Settings: follow the phone, or always light / dark. */
  preference: AppearancePreference;
  setPreference: (p: AppearancePreference) => void;
};

const STORAGE_KEY = 'baddies.appearance';

const ThemeContext = createContext<ThemeValue>({
  scheme: 'light',
  colors: lightColors,
  preference: 'system',
  setPreference: () => {},
});

/** Overrides the native appearance too, so system UI (alerts, pickers, keyboards) matches. */
function applyNative(p: AppearancePreference) {
  try {
    Appearance.setColorScheme(p === 'system' ? 'unspecified' : p);
  } catch {
    // Not available on every platform (web); the JS palette still switches.
  }
}

/**
 * Baddies is light mode only: the app always uses the light palette, and system UI (alerts, pickers,
 * keyboards) is forced light to match, whatever the phone is set to. The dark palette is kept above
 * in case dark mode comes back.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference: AppearancePreference = 'light';
  useEffect(() => {
    applyNative('light');
    // Forget any theme chosen before dark mode was removed.
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }, []);
  const setPreference = useCallback((_p: AppearancePreference) => {}, []);
  const scheme: ColorScheme = 'light';
  const value = useMemo(
    () => ({ scheme, colors: palettes[scheme], preference, setPreference }),
    [scheme, preference, setPreference],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/**
 * Themed version of `StyleSheet.create`: pass a function of the palette, get back a hook that
 * returns the styles for the current light/dark scheme (built once per scheme).
 */
type NamedStyles = Parameters<typeof StyleSheet.create>[0];

export function createStyles<S extends NamedStyles>(factory: (colors: Palette) => S & NamedStyles): () => Readonly<S> {
  const cache: Partial<Record<ColorScheme, Readonly<S>>> = {};
  return function useStyles() {
    const { scheme } = useTheme();
    return (cache[scheme] ??= StyleSheet.create(factory(palettes[scheme])));
  };
}
