import Constants from 'expo-constants';
import { Undertone } from './data/undertone';
import { supabase } from './lib/supabase';

const LOCAL_PORT = 8787;

/**
 * Where the try-on endpoints live:
 * - EXPO_PUBLIC_TRYON_URL, if set ("local" means the Node server on the computer running Expo).
 * - Development builds otherwise use that local server (npm run tryon-server) on port 8787.
 * - Release builds use the `tryon` Supabase Edge Function on EXPO_PUBLIC_SUPABASE_URL.
 */
function serverUrl(): string {
  const env = process.env.EXPO_PUBLIC_TRYON_URL?.trim();
  if (env && env !== 'local') return env.replace(/\/$/, '');
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  if (!env && !__DEV__ && supabaseUrl) return `${supabaseUrl.replace(/\/$/, '')}/functions/v1/tryon`;
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:${LOCAL_PORT}`;
}

async function post(path: string, payload: object): Promise<string> {
  const base = serverUrl();
  // The hosted function checks the session for an active subscription; the local server ignores it.
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const isLocal = base.endsWith(`:${LOCAL_PORT}`);
  if (!token && !isLocal) throw new Error('Sign in to use Glam.');
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        apikey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      isLocal
        ? `Can't reach the try-on server at ${base}. Is it running? (npm run tryon-server)`
        : "Can't reach the try-on service. Check your connection and try again.",
    );
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.url) throw new Error(body.error ?? body.message ?? `Request failed (${res.status})`);
  return body.url as string;
}

/** Most reference photos "Your own style" takes (MAX_REFERENCES on the server). */
export const MAX_REFERENCES = 3;

/**
 * Full look in one edit. referenceUrls: makeup reference photos for the custom look,
 * each uploaded first with uploadSelfie.
 */
export function tryOnLook(opts: {
  imageBase64: string;
  mimeType: string;
  lookId: string;
  undertone: Undertone;
  custom?: string;
  referenceUrls?: string[];
}) {
  return post('/try-on', opts);
}

/** Upload a selfie (or a reference photo) once; the returned url is the input for the first tutorial step. */
export function uploadSelfie(opts: { imageBase64: string; mimeType: string }) {
  return post('/upload', opts);
}

/**
 * Apply one tutorial step on top of imageUrl (the selfie, or the previous step's result).
 * Pass urls back exactly as returned: the hosted function signs them in their #fragment.
 */
export function applyStep(opts: {
  imageUrl: string;
  lookId: string;
  stepIndex: number;
  undertone: Undertone;
  custom?: string;
  referenceUrls?: string[];
}) {
  return post('/step', opts);
}
