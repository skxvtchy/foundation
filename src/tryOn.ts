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

/** Plain-words reasons for the failures people actually hit. */
function friendly(status: number, raw: string) {
  if (/Higgsfield 402|credit|insufficient|balance/i.test(raw)) return 'The image service is out of credits, so no photos can be made right now.';
  if (status === 403) return 'Step photos need Premium on your account. Dev Premium only unlocks the app on this phone, not the image service.';
  if (status === 401) return 'Sign in again to make step photos.';
  // Server messages name the provider; people only see "the image service".
  return raw.replace(/Higgsfield/gi, 'the image service');
}

/** This account already had its free glow-up. */
export class GlowUpUsedError extends Error {}

async function postJson(path: string, payload: object): Promise<Record<string, unknown>> {
  const base = serverUrl();
  // The hosted function checks the session for an active subscription; the local server ignores it.
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const isLocal = base.endsWith(`:${LOCAL_PORT}`);
  // The dev "Skip to app" buttons have no account, so the hosted service can't run for them.
  if (!token && !isLocal) throw new Error('Sign in with a real account to make step photos. The dev skip buttons have no account.');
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
  // Onboarding's glow-up is once per account; the screen just moves on.
  if (res.status === 409) throw new GlowUpUsedError();
  if (!res.ok) throw new Error(friendly(res.status, body.error ?? body.message ?? `Request failed (${res.status})`));
  return body;
}

async function post(path: string, payload: object): Promise<string> {
  const body = await postJson(path, payload);
  if (!body.url) throw new Error('The image service sent back no photo. Please try again.');
  return body.url as string;
}

/** This week's scans: the plan's allowance and how many are used. Null when it can't be known (signed out, local server). */
export async function scanUsage(): Promise<{ limit: number; used: number } | null> {
  try {
    const body = await postJson('/usage', {});
    return typeof body.limit === 'number' && typeof body.used === 'number' ? { limit: body.limit, used: body.used } : null;
  } catch {
    return null;
  }
}

/** Reference photos "Your own style" takes: one. The server allows up to its own MAX_REFERENCES (3). */
export const MAX_REFERENCES = 1;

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

/** Onboarding's glow-up: the same person with clearer, glowing skin. Free, once per account. */
export function glowUp(opts: { imageBase64: string; mimeType: string }) {
  return post('/glow-up', opts);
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

/**
 * Every step photo of a look at the same time (or only stepIndexes, to redo failed ones), each made
 * from the uploaded selfie. One call counts as one scan. urls[i] is null where step i failed.
 */
export async function makeSteps(opts: {
  imageUrl: string;
  lookId: string;
  undertone: Undertone;
  stepIndexes?: number[];
  custom?: string;
  referenceUrls?: string[];
}): Promise<{ urls: (string | null)[]; errors: Record<number, string> }> {
  // canvas: every look starts with step 0, the blank canvas.
  const body = await postJson('/steps', { ...opts, canvas: true });
  return { urls: (body.urls as (string | null)[]) ?? [], errors: (body.errors as Record<number, string>) ?? {} };
}
