import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

/** Face photos added in Glam (saved copies on this phone), newest first, so an earlier one can be used again. */
const KEY = 'baddies.uploads.v1';
const MAX = 40;
const listeners = new Set<(uris: string[]) => void>();

async function read(): Promise<string[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as string[];
  } catch {
    return [];
  }
}

async function write(uris: string[]) {
  const kept = uris.slice(0, MAX);
  await AsyncStorage.setItem(KEY, JSON.stringify(kept)).catch(() => {});
  listeners.forEach((l) => l(kept));
}

export const rememberUpload = async (uri: string) => write([uri, ...(await read()).filter((u) => u !== uri)]);

export function useUploads() {
  const [uploads, setUploads] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    read().then((u) => live && setUploads(u));
    listeners.add(setUploads);
    return () => {
      live = false;
      listeners.delete(setUploads);
    };
  }, []);
  /** Takes a photo off the list; the file stays, since a scan or journal day may still show it. */
  const forget = useCallback(async (uri: string) => write((await read()).filter((u) => u !== uri)), []);
  return { uploads, forget };
}

/** When a saved photo was taken, from its file name (savePhoto names files by the time); 0 when unknown. */
export const savedAt = (uri?: string) => Number(uri?.match(/\/(\d{13})\.\w+$/)?.[1] ?? 0);
