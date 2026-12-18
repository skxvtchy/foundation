import Constants from 'expo-constants';
import { Undertone } from './data/undertone';

/**
 * Where the try-on server lives. Set EXPO_PUBLIC_TRYON_URL for a deployed server;
 * in development we default to port 8787 on the same machine running Expo.
 */
function serverUrl(): string {
  const env = process.env.EXPO_PUBLIC_TRYON_URL;
  if (env) return env.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:8787`;
}

async function post(path: string, payload: object): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${serverUrl()}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(`Can't reach the try-on server at ${serverUrl()}. Is it running? (npm run tryon-server)`);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.url) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body.url as string;
}

/** Full look in one edit. */
export function tryOnLook(opts: { imageBase64: string; mimeType: string; lookId: string; undertone: Undertone; custom?: string }) {
  return post('/try-on', opts);
}

/** Upload a selfie once; the returned url is the input for the first tutorial step. */
export function uploadSelfie(opts: { imageBase64: string; mimeType: string }) {
  return post('/upload', opts);
}

/** Apply one tutorial step on top of imageUrl (the selfie, or the previous step's result). */
export function applyStep(opts: { imageUrl: string; lookId: string; stepIndex: number; undertone: Undertone; custom?: string }) {
  return post('/step', opts);
}
