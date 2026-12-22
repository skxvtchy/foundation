import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { isBeautyId } from './beautyProducts';
import { CustomProduct, findProduct } from './data/products';
import { addDays, today } from './dates';
import { JournalEntry, Rating, productUsage } from './useAppData';

/** Where you've put a product on Yours, overriding what the app works out from your logs. */
export type Place = 'using' | 'tried' | 'removed';
const KEY = 'baddies.shelf';

/** Your own sorting of products into Using now / Tried (or hidden), kept on this phone. */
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

const RECENT_DAYS = 14;

/**
 * Every product you use or have used, latest first. `using` ones are opened, or logged in the last two
 * weeks. Your own sorting wins: products you moved or added by hand, minus ones you removed.
 */
export function yourProducts({ entries, opened, ratings, place, customProducts }: {
  entries: JournalEntry[];
  opened: Record<string, string>;
  ratings: Record<string, Rating>;
  place: Record<string, Place>;
  customProducts: CustomProduct[];
}) {
  const usage = productUsage(entries);
  const since = addDays(today(), -(RECENT_DAYS - 1));
  const last = (id: string) => usage[id]?.last ?? opened[id] ?? '';
  return [...new Set([...Object.keys(opened), ...Object.keys(usage), ...Object.keys(ratings), ...Object.keys(place)])]
    .filter((id) => place[id] !== 'removed')
    .flatMap((id) => {
      const p = findProduct(id, customProducts);
      // Real products only: a Shop listing, or one added from a link. Hand-typed ones have neither.
      if (!p || !(isBeautyId(id) || p.link)) return [];
      const using = place[id] === 'using' || (place[id] !== 'tried' && (!!opened[id] || (usage[id]?.last ?? '') >= since));
      return [{ id, p, using, count: usage[id]?.count ?? 0 }];
    })
    .sort((a, b) => last(b.id).localeCompare(last(a.id)));
}
