import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CustomProduct, Profile } from './data/products';
import { mergeEntries, twinOf } from './entryKind';

/** Stars out of 5. */
export type Rating = 1 | 2 | 3 | 4 | 5;

/** Ratings saved before stars (love / ok / nope) become 5, 3 and 1 stars. */
export function toStars(r: unknown): Rating | null {
  if (r === 'love') return 5;
  if (r === 'ok') return 3;
  if (r === 'nope') return 1;
  const n = Math.round(Number(r));
  return n >= 1 && n <= 5 ? (n as Rating) : null;
}

function starsOnly(ratings: Record<string, unknown> | undefined): Record<string, Rating> {
  const out: Record<string, Rating> = {};
  for (const [id, r] of Object.entries(ratings ?? {})) {
    const s = toStars(r);
    if (s) out[id] = s;
  }
  return out;
}

export type JournalEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  photoUri?: string; // saved in the app's documents folder
  note: string;
  productIds: string[];
  lookId?: string; // set when the entry came from an AI try-on
  /** The other angles of a face scan (left, right, chin up, chin down); photoUri is the front. */
  scan?: Partial<Record<ScanAngle, string>>;
  /** How good the makeup turned out that day, 1–5 stars (makeup days only). */
  rating?: number;
};

export type ScanAngle = 'front' | 'left' | 'right' | 'up' | 'down';

type Data = {
  profile: Profile | null;
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  /** Your optional note on a product you rated. */
  notes: Record<string, string>;
  customProducts: CustomProduct[];
  opened: Record<string, string>; // productId → YYYY-MM-DD the current one was opened
  remindersOn: boolean; // expiry push reminders
  ranking: string[]; // product ids, your favourite first
  saved: string[]; // feed post ids you've saved, newest first
  /** Onboarding answers saved on reaching the account step, until the new account signs in. */
  pendingOnboarding: { profile: Profile; remindersOn: boolean } | null;
};

export type SyncPatch = {
  entries: { put: JournalEntry[]; del: string[] };
  opened: { put: Record<string, string>; del: string[] };
  customProducts: { put: CustomProduct[]; del: string[] };
};

const KEY = 'foundation.data.v2';
const EMPTY: Data = { profile: null, entries: [], ratings: {}, notes: {}, customProducts: [], opened: {}, remindersOn: false, ranking: [], saved: [], pendingOnboarding: null };

/** All app state, persisted on device. */
export function useAppData() {
  const [loaded, setLoaded] = useState(false);
  const [data, setData] = useState<Data>(EMPTY);
  const ready = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw);
        setData({ ...EMPTY, ...saved, ratings: starsOnly(saved.ratings) });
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

  // The latest data, for saveEntry to look up the day's other entries without re-creating itself.
  const latest = useRef(data);
  useEffect(() => {
    latest.current = data;
  }, [data]);

  /**
   * Saves an entry. One skincare and one makeup log a day: another of the same kind that day
   * is folded into the first. Returns the id the entry was saved under.
   */
  const saveEntry = useCallback((entry: JournalEntry): string => {
    const { entries, customProducts } = latest.current;
    const twin = twinOf(entry, entries, customProducts);
    const saved = twin ? mergeEntries(twin, entry) : entry;
    setData((d) => {
      const others = d.entries.filter((e) => e.id !== entry.id && e.id !== saved.id);
      return { ...d, entries: [...others, saved].sort(byNewest) };
    });
    return saved.id;
  }, []);

  const deleteEntry = useCallback(
    (id: string) => setData((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== id) })),
    [],
  );

  const rateProduct = useCallback(
    /** Stars (null removes the rating and its note); a note, when given, replaces the old one ('' clears it). */
    (id: string, rating: Rating | null, note?: string) =>
      setData((d) => {
        const ratings = { ...d.ratings };
        const notes = { ...d.notes };
        if (rating) ratings[id] = rating;
        else delete ratings[id];
        if (!rating || note !== undefined) {
          const n = rating ? note?.trim() : '';
          if (n) notes[id] = n.slice(0, 500);
          else delete notes[id];
        }
        return { ...d, ratings, notes };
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

  /** Saves a product under a known id (e.g. one from the full catalog), replacing any with that id. */
  const saveCustomProduct = useCallback(
    (p: CustomProduct) =>
      setData((d) => ({ ...d, customProducts: [...d.customProducts.filter((x) => x.id !== p.id), p] })),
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
  const setPendingOnboarding = useCallback(
    (pendingOnboarding: Data['pendingOnboarding']) => setData((d) => ({ ...d, pendingOnboarding })),
    [],
  );
  const setRanking = useCallback((ranking: string[]) => setData((d) => ({ ...d, ranking })), []);
  const toggleSaved = useCallback(
    (postId: string) =>
      setData((d) => ({ ...d, saved: d.saved.includes(postId) ? d.saved.filter((id) => id !== postId) : [postId, ...d.saved] })),
    [],
  );

  /** Applies what AppDataSync found on the server: rows to add or replace, and ids deleted elsewhere. */
  const applySync = useCallback(
    (patch: SyncPatch) =>
      setData((d) => {
        const delEntries = new Set(patch.entries.del);
        const putEntries = new Map(patch.entries.put.map((e) => [e.id, e]));
        const entries = [
          ...d.entries.filter((e) => !delEntries.has(e.id) && !putEntries.has(e.id)),
          ...putEntries.values(),
        ].sort(byNewest);
        const opened = { ...d.opened, ...patch.opened.put };
        for (const id of patch.opened.del) delete opened[id];
        const delCustom = new Set([...patch.customProducts.del, ...patch.customProducts.put.map((p) => p.id)]);
        // Rows saved before the server kept photos and links have none: hold on to the phone's.
        const local = new Map(d.customProducts.map((p) => [p.id, p]));
        const pulled = patch.customProducts.put.map((p) => ({
          ...p,
          imageUrl: p.imageUrl ?? local.get(p.id)?.imageUrl,
          link: p.link ?? local.get(p.id)?.link,
        }));
        const customProducts = [...d.customProducts.filter((p) => !delCustom.has(p.id)), ...pulled];
        return { ...d, entries, opened, customProducts };
      }),
    [],
  );

  return {
    loaded, ...data, setProfile, saveEntry, deleteEntry, rateProduct, addCustomProduct, saveCustomProduct, setOpened, setRemindersOn, setRanking, toggleSaved,
    setPendingOnboarding, applySync,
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
