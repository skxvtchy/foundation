import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { LookGuide } from './copyLook';

/**
 * A look you made yourself: a description, a reference photo (a saved copy on this phone), or both.
 * One copied from a photo or video also has its steps and products.
 */
export type SavedStyle = { id: string; text: string; photoUri?: string; guide?: LookGuide };

const KEY = 'baddies.own-styles.v1';
const MAX = 30;

/** Your own styles, last used first. */
export function useSavedStyles() {
  const [savedStyles, setStyles] = useState<SavedStyle[]>([]);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => live && raw && setStyles(JSON.parse(raw) as SavedStyle[]))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const change = useCallback((next: (all: SavedStyle[]) => SavedStyle[]) => {
    setStyles((all) => {
      const kept = next(all).slice(0, MAX);
      AsyncStorage.setItem(KEY, JSON.stringify(kept)).catch(() => {});
      return kept;
    });
  }, []);
  /** Adds a style, or updates the one with the same id. */
  const saveStyle = useCallback((s: SavedStyle) => change((all) => [s, ...all.filter((x) => x.id !== s.id)]), [change]);
  const removeStyle = useCallback((id: string) => change((all) => all.filter((x) => x.id !== id)), [change]);
  return { savedStyles, saveStyle, removeStyle };
}
