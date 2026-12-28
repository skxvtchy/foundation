import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { LookGuide } from './copyLook';
import { downloadPhoto } from './photos';

/** One finished Glam generation, kept on the phone: a final look, or a full set of step photos. */
export type GlamItem = {
  id: string;
  lookId: string;
  lookName: string;
  kind: 'look' | 'steps';
  /** Saved copies in the app's documents folder (the AI links expire). Steps are in order. */
  photos: string[];
  createdAt: string;
  /** For a look copied from a photo or video: its steps and products. Kept on this phone only. */
  guide?: LookGuide;
};

/** The look id a saved glow-up has. */
export const GLOW_UP_ID = 'glow-up';

const KEY = 'baddies.glam-history';
const MAX = 60;
const listeners = new Set<(items: GlamItem[]) => void>();

async function read(): Promise<GlamItem[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as GlamItem[];
  } catch {
    return [];
  }
}

async function write(items: GlamItem[]) {
  const kept = items.slice(0, MAX);
  await AsyncStorage.setItem(KEY, JSON.stringify(kept));
  listeners.forEach((l) => l(kept));
}

/** Saves a generation (downloading its photos first). Failures are ignored: history is a nice-to-have. */
export async function saveGlam(item: Omit<GlamItem, 'id' | 'createdAt' | 'photos'> & { urls: string[] }) {
  try {
    const photos = await Promise.all(item.urls.map((u) => (u.startsWith('file:') ? u : downloadPhoto(u))));
    const { urls: _urls, ...rest } = item;
    await write([{ ...rest, photos, id: String(Date.now()), createdAt: new Date().toISOString() }, ...(await read())]);
  } catch {
    // Offline or out of space: skip.
  }
}

/** Applies what AppDataSync found on the server: generations to add or replace, and ids deleted elsewhere. */
export async function applyGlamSync(put: GlamItem[], del: string[]) {
  if (!put.length && !del.length) return;
  const drop = new Set([...del, ...put.map((i) => i.id)]);
  const old = await read();
  // The server doesn't keep the steps and products of a copied look, so hold on to the ones here.
  const guides = new Map(old.map((i) => [i.id, i.guide]));
  const items = [...old.filter((i) => !drop.has(i.id)), ...put.map((i) => ({ ...i, guide: guides.get(i.id) }))];
  await write(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
}

/** The saved generations, newest first, kept up to date. */
export function useGlamHistory() {
  const [items, setItems] = useState<GlamItem[] | null>(null);
  useEffect(() => {
    let live = true;
    read().then((i) => live && setItems(i));
    const l = (i: GlamItem[]) => setItems(i);
    listeners.add(l);
    return () => {
      live = false;
      listeners.delete(l);
    };
  }, []);
  const remove = useCallback(async (id: string) => write((await read()).filter((i) => i.id !== id)), []);
  return { items, remove };
}
