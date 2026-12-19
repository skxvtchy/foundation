import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

/** Where you've put a product on Yours, overriding what the app works out from your logs. */
export type Place = 'using' | 'tried' | 'removed';
const KEY = 'baddies.shelf';

/** Your own sorting of products into Using now / Tried before (or hidden), kept on this phone. */
export function useShelf() {
  const [place, setPlaceState] = useState<Record<string, Place>>({});
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setPlaceState(JSON.parse(raw) as Record<string, Place>))
      .catch(() => {});
  }, []);
  const setPlace = useCallback((id: string, p: Place | null) => {
    setPlaceState((cur) => {
      const next = { ...cur };
      if (p) next[id] = p;
      else delete next[id];
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);
  return { place, setPlace };
}
