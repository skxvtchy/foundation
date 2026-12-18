import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';

const lightColors = {
  bg: '#FFF8F5',
  card: '#FFFFFF',
  ink: '#2B1E24',
  muted: '#7D6A72',
  rose: '#D9507A',
  roseSoft: '#FCE4EC',
  /** Very light rose wash behind a selected plan / premium column. */
  roseTint: '#FFF5F8',
  peach: '#FFE8DC',
  line: '#F0DDE3',
  good: '#2E9E6A',
  goodSoft: '#E3F5EC',
  bad: '#C8414B',
  badSoft: '#FBE5E7',
  /** Amber text for "expiring soon" badges. */
  warn: '#B4572A',
  /** Pale gold behind earned badges. */
  gold: '#FFEDB8',
  /** Pink used by bar and heatmap fills. */
  chart: '#F2A7BE',
  /** iOS-style grouped background: white cards sit on it without borders. */
  grouped: '#F6F1F2',
  /** Neutral fill for pills, segmented controls, inputs and pressed rows. */
  fill: '#F3EDEF',
  /** Border of an unchecked checkbox / radio. */
  control: '#D8CDD1',
  /** Background of a disabled primary button. */
  disabled: '#CFC4C8',
  /** Hairline separators and the tertiary label tone (chevrons, empty states). */
  separator: 'rgba(43,30,36,0.12)',
  tertiary: '#B9ABB1',
  /** Frosted surface of floating glass buttons. */
  glass: 'rgba(255,255,255,0.62)',
  glassBorder: 'rgba(255,255,255,0.9)',
  /** Dark surface under white text (primary buttons, selected pills, stat cards). */
  inverse: '#2B1E24',
  /** Shadow tint. */
  shadow: '#2B1E24',
};

export type Palette = typeof lightColors;
export type ColorScheme = 'light' | 'dark';
export type AppearancePreference = 'system' | ColorScheme;

const darkColors: Palette = {
  bg: '#141012',
  card: '#221A1E',
  ink: '#F6ECEF',
  muted: '#A8959C',
  rose: '#E8638D',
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

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<AppearancePreference>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark') {
          setPref(v);
          applyNative(v);
        }
      })
      .catch(() => {});
  }, []);

  const setPreference = useCallback((p: AppearancePreference) => {
    setPref(p);
    applyNative(p);
    AsyncStorage.setItem(STORAGE_KEY, p).catch(() => {});
  }, []);

  const scheme: ColorScheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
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
