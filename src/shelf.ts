import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { isBeautyId } from './beautyProducts';
import { CustomProduct, findProduct } from './data/products';
import { addDays, today } from './dates';
import { JournalEntry, Rating, productUsage } from './useAppData';

/** Where you've put a product on Yours, overriding what the app works out from your logs. */
export type Place = 'using' | 'tried' | 'removed';
const KEY = 'baddies.shelf';

// One copy for the whole app, so a change on a product shows on your profile and Yours right away.
let places: Record<string, Place> = {};
const listeners = new Set<() => void>();
const change = (next: Record<string, Place>) => {
  places = next;
  listeners.forEach((l) => l());
};
const loaded = AsyncStorage.getItem(KEY)
  .then((raw) => raw && change({ ...(JSON.parse(raw) as Record<string, Place>), ...places }))
  .catch(() => {});

const setPlace = (id: string, p: Place | null) => {
  const next = { ...places };
  if (p) next[id] = p;
  else delete next[id];
  change(next);
  // Written only once the saved ones are in, so an early tap can't wipe them.
  void loaded.then(() => AsyncStorage.setItem(KEY, JSON.stringify(places))).catch(() => {});
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const current = () => places;

/** Your own sorting of products into Using now / Tried (or hidden), kept on this phone. */
export function useShelf() {
  return { place: useSyncExternalStore(subscribe, current, current), setPlace };
}

const RECENT_DAYS = 14;

type Yours = {
  entries: JournalEntry[];
  opened: Record<string, string>;
  ratings: Record<string, Rating>;
  place: Record<string, Place>;
};

/** Whether you use a product now, have tried it, or neither. Your own sorting wins over what your logs say. */
export function statusOf(id: string, { entries, opened, ratings, place }: Yours, usage = productUsage(entries)): 'using' | 'tried' | null {
  if (place[id]) return place[id] === 'removed' ? null : place[id];
  if (opened[id] || (usage[id]?.last ?? '') >= addDays(today(), -(RECENT_DAYS - 1))) return 'using';
  return usage[id] || ratings[id] ? 'tried' : null;
}

/** Every product you use or have used, latest first. `using` ones are opened, or logged in the last two weeks. */
export function yourProducts({ customProducts, ...yours }: Yours & { customProducts: CustomProduct[] }) {
  const { entries, opened, ratings, place } = yours;
  const usage = productUsage(entries);
  const last = (id: string) => usage[id]?.last ?? opened[id] ?? '';
  return [...new Set([...Object.keys(opened), ...Object.keys(usage), ...Object.keys(ratings), ...Object.keys(place)])]
    .flatMap((id) => {
      const status = statusOf(id, yours, usage);
      const p = findProduct(id, customProducts);
      // Real products only: a Shop listing, or one added from a link. Hand-typed ones have neither.
      if (!status || !p || !(isBeautyId(id) || p.link)) return [];
      return [{ id, p, using: status === 'using', count: usage[id]?.count ?? 0 }];
    })
    .sort((a, b) => last(b.id).localeCompare(last(a.id)));
}
