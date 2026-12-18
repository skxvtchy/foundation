import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CustomProduct, Profile } from './data/products';

export type Rating = 'love' | 'ok' | 'nope';

export type JournalEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  photoUri?: string; // saved in the app's documents folder
  note: string;
  productIds: string[];
  lookId?: string; // set when the entry came from an AI try-on
};

type Data = {
  profile: Profile | null;
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  customProducts: CustomProduct[];
  opened: Record<string, string>; // productId → YYYY-MM-DD the current one was opened
  remindersOn: boolean; // expiry push reminders
  ranking: string[]; // product ids, your favourite first
  saved: string[]; // feed post ids you've saved, newest first
};

const KEY = 'foundation.data.v2';
const EMPTY: Data = { profile: null, entries: [], ratings: {}, customProducts: [], opened: {}, remindersOn: false, ranking: [], saved: [] };

/** All app state, persisted on device. */
export function useAppData() {
  const [loaded, setLoaded] = useState(false);
  const [data, setData] = useState<Data>(EMPTY);
  const ready = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setData({ ...EMPTY, ...JSON.parse(raw) });
      })
      .catch(() => {})
      .finally(() => {
        ready.current = true;
        setLoaded(true);
      });
  }, []);

  // Persist every change after the initial load.
  useEffect(() => {
    if (ready.current) AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {});
  }, [data]);

  const setProfile = useCallback((profile: Profile) => setData((d) => ({ ...d, profile })), []);

  const saveEntry = useCallback(
    (entry: JournalEntry) =>
      setData((d) => {
        const others = d.entries.filter((e) => e.id !== entry.id);
        return { ...d, entries: [...others, entry].sort(byNewest) };
      }),
    [],
  );

  const deleteEntry = useCallback(
    (id: string) => setData((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== id) })),
    [],
  );

  const rateProduct = useCallback(
    (id: string, rating: Rating | null) =>
      setData((d) => {
        const ratings = { ...d.ratings };
        if (rating) ratings[id] = rating;
        else delete ratings[id];
        return { ...d, ratings };
      }),
    [],
  );

  const addCustomProduct = useCallback(
    (p: Omit<CustomProduct, 'id'>): CustomProduct => {
      const product = { ...p, id: `custom-${Date.now()}` };
      setData((d) => ({ ...d, customProducts: [...d.customProducts, product] }));
      return product;
    },
    [],
  );

  /** Record when the product was opened; null stops tracking it. */
  const setOpened = useCallback(
    (id: string, date: string | null) =>
      setData((d) => {
        const opened = { ...d.opened };
        if (date) opened[id] = date;
        else delete opened[id];
        return { ...d, opened };
      }),
    [],
  );

  const setRemindersOn = useCallback((remindersOn: boolean) => setData((d) => ({ ...d, remindersOn })), []);
  const setRanking = useCallback((ranking: string[]) => setData((d) => ({ ...d, ranking })), []);
  const toggleSaved = useCallback(
    (postId: string) =>
      setData((d) => ({ ...d, saved: d.saved.includes(postId) ? d.saved.filter((id) => id !== postId) : [postId, ...d.saved] })),
    [],
  );

  return {
    loaded, ...data, setProfile, saveEntry, deleteEntry, rateProduct, addCustomProduct, setOpened, setRemindersOn, setRanking, toggleSaved,
  };
}

function byNewest(a: JournalEntry, b: JournalEntry) {
  return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
}

/** Usage stats per product, derived from journal entries. */
export function productUsage(entries: JournalEntry[]) {
  const usage: Record<string, { count: number; first: string; last: string }> = {};
  for (const e of entries) {
    for (const id of e.productIds) {
      const u = usage[id];
      if (!u) usage[id] = { count: 1, first: e.date, last: e.date };
      else {
        u.count++;
        if (e.date < u.first) u.first = e.date;
        if (e.date > u.last) u.last = e.date;
      }
    }
  }
  return usage;
}
