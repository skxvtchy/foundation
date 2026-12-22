// Glam AI try-on: the hosted version of server/tryon-server.mjs, with the same routes and shapes.
// The Higgsfield keys live only here, as Supabase secrets:
//   supabase secrets set HF_API_KEY_ID=... HF_API_KEY_SECRET=...
//
// POST /functions/v1/tryon/try-on  { imageBase64, mimeType, lookId, undertone, custom?, referenceUrls? }  ->  { url }
// POST /functions/v1/tryon/upload  { imageBase64, mimeType }                                              ->  { url }
// POST /functions/v1/tryon/step    { imageUrl, lookId, stepIndex, undertone, custom?, referenceUrls? }    ->  { url }
// POST /functions/v1/tryon/steps   { imageUrl, lookId, undertone, stepIndexes?, canvas?, custom?, referenceUrls? } -> { urls, errors }
//   Makes every step photo at the same time, each from the bare selfie. One call counts as one scan.
//   referenceUrls: up to 3 makeup reference photos for the "custom" look, each uploaded first with /upload.
// POST /functions/v1/tryon/glow-up { imageBase64, mimeType }                                              ->  { url }
//   Onboarding's clearer-skin preview. Any signed-in account, before subscribing, once ever.
// GET  /functions/v1/tryon/health                                                         ->  { ok, configured }
//
// Every other POST needs a signed-in user with an active subscription (public.has_active_subscription(),
// run with the caller's own JWT), so free users can't spend AI credits by calling this directly.
//
// /step only accepts images this function handed out to the same user. Function instances share no
// memory, so instead of the local server's in-memory list, each returned url carries an HMAC in its
// #fragment (keyed with HF_API_KEY_SECRET). The fragment is never sent when the image is loaded.

import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, HttpError, json } from '../_shared/apple.ts';
import {
  buildPrompt, buildStepPrompt, buildStepsSoFarPrompt, CUSTOM_ID, GLOW_UP_PROMPT, MAX_REFERENCES, NEGATIVE_PROMPT, stepCount,
} from '../_shared/looks.mjs';

const HF = 'https://api.higgsfield.ai';
const MODEL = 'alibaba/qwen-image-3/edit';
const KEY_ID = Deno.env.get('HF_API_KEY_ID');
const KEY_SECRET = Deno.env.get('HF_API_KEY_SECRET');
const configured = Boolean(KEY_ID && KEY_SECRET);
const MAX_BASE64 = 15 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
// Edge functions are stopped after 150 s of wall time on the free plan, so give up on a job before that.
const JOB_TIMEOUT_MS = 125_000;

type Body = Record<string, unknown>;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const route = new URL(req.url).pathname.replace(/^.*?\/tryon(?=\/|$)/, '') || '/';
  try {
    if (req.method === 'GET' && route === '/health') return json(200, { ok: true, configured });
    const routes: Record<string, (b: Body, userId: string) => Promise<Record<string, unknown>>> = {
      '/try-on': tryOn,
      '/upload': upload,
      '/step': step,
      '/steps': steps,
    };
    if (req.method === 'POST' && route === '/usage') {
      // Not Premium: no scans (rather than an error), so the app can just show the count.
      const userId = await premiumCaller(req).catch((e) => {
        if (e instanceof HttpError && e.status === 403) return null;
        throw e;
      });
      return json(200, userId ? await usage(userId) : { limit: 0, used: 0 });
    }
    const isGlowUp = req.method === 'POST' && route === '/glow-up';
    const handler = req.method === 'POST' ? routes[route] : undefined;
    if (!handler && !isGlowUp) throw new HttpError(404, 'Not found');

    // The glow-up checks Premium itself: 3 friends joining also unlocks it.
    const who = isGlowUp ? await caller(req) : null;
    const userId = who?.userId ?? (await premiumCaller(req));
    if (!configured) throw new HttpError(503, 'Try-on is not set up yet (missing HF_API_KEY_ID / HF_API_KEY_SECRET).');
    const body = (await req.json().catch(() => null)) as Body | null;
    if (!body || typeof body !== 'object') throw new HttpError(400, 'Expected a JSON body');
    return json(200, who ? await glowUp(body, who) : await handler!(body, userId));
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status >= 500) console.error('[tryon]', route, e);
    return json(status, { error: e instanceof Error ? e.message : 'Something went wrong' });
  }
});

/** The signed-in caller, and a client that acts as them. */
async function caller(req: Request) {
  const authorization = req.headers.get('Authorization') ?? '';
  const jwt = authorization.replace(/^Bearer /, '');
  if (!jwt) throw new HttpError(401, 'Sign in to use Glam.');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? '';
  // A client that acts as the caller, so auth.uid() inside the SQL function is them.
  const asUser = createClient(Deno.env.get('SUPABASE_URL')!, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: user, error: userError } = await asUser.auth.getUser(jwt);
  if (userError || !user.user) throw new HttpError(401, 'Sign in to use Glam.');
  return { userId: user.user.id, asUser };
}

/** The caller's user id, if they're signed in and have an active subscription. */
async function premiumCaller(req: Request): Promise<string> {
  const { userId, asUser } = await caller(req);
  const { data: active, error } = await asUser.rpc('has_active_subscription');
  if (error) throw new HttpError(500, `Subscription check failed: ${error.message}`);
  if (active !== true) throw new HttpError(403, 'Glam is a Premium feature. Subscribe to try looks on.');
  return userId;
}

async function tryOn(b: Body, userId: string) {
  const refs = await references(b, userId);
  const prompt = buildPrompt(b.lookId, b.undertone, b.custom, refs.length);
  if (!prompt) throw new HttpError(400, `Unknown look "${b.lookId}"`);
  await checkLimit(userId);
  const selfie = await uploadSelfie(b.imageBase64, b.mimeType);
  const url = await sign(await runEdit([selfie, ...refs], prompt), userId);
  await recordScan(userId, 'look', b.lookId);
  return { url };
}

const GLOW_UP = 'glow-up';

/**
 * One glow-up per account, for Premium or for the free scan earned when 3 friends join with your code.
 * It's claimed in glam_scans before any credit is spent, and the earliest claim wins, so sending several
 * requests at once still makes only one. A failed one gives the claim and the free scan back.
 */
async function glowUp(b: Body, { userId, asUser }: Awaited<ReturnType<typeof caller>>) {
  const db = admin();
  const { data: claim, error } = await db
    .from('glam_scans').insert({ user_id: userId, kind: 'look', look_id: GLOW_UP }).select('id').single();
  if (error) throw new HttpError(500, error.message);
  let spentInvite = false;
  const release = async () => {
    await db.from('glam_scans').delete().eq('id', claim.id);
    if (spentInvite) await db.from('invite_scans').update({ used_at: null }).eq('user_id', userId);
  };
  try {
    const { data: first, error: firstError } = await db
      .from('glam_scans').select('id').eq('user_id', userId).eq('look_id', GLOW_UP).order('id').limit(1).single();
    if (firstError) throw new HttpError(500, firstError.message);
    if (first.id !== claim.id) throw new HttpError(409, 'You’ve already had your glow-up.');
    const { data: active, error: activeError } = await asUser.rpc('has_active_subscription');
    if (activeError) throw new HttpError(500, `Subscription check failed: ${activeError.message}`);
    if (active !== true) {
      const { data: free, error: freeError } = await asUser.rpc('use_invite_scan');
      if (freeError) throw new HttpError(500, freeError.message);
      if (free !== true) throw new HttpError(403, 'The glow-up scan is a Premium feature. Get Premium, or have 3 friends sign up with your code for 1 free scan.');
      spentInvite = true;
    }
    const selfie = await uploadSelfie(b.imageBase64, b.mimeType);
    return { url: await sign(await runEdit([selfie], GLOW_UP_PROMPT), userId) };
  } catch (e) {
    await release();
    throw e;
  }
}

async function upload(b: Body, userId: string) {
  return { url: await sign(await uploadSelfie(b.imageBase64, b.mimeType), userId) };
}

async function step(b: Body, userId: string) {
  const stepIndex = Number(b.stepIndex);
  const refs = await references(b, userId);
  const prompt = buildStepPrompt(b.lookId, stepIndex, b.undertone, b.custom, refs.length);
  if (!prompt) throw new HttpError(400, `Unknown step ${b.stepIndex} of look "${b.lookId}"`);
  const imageUrl = await verify(b.imageUrl, userId);
  return { url: await sign(await runEdit([imageUrl, ...refs], prompt), userId) };
}

/**
 * All of a look's step photos at once (or just stepIndexes, to redo the ones that failed). Each is made
 * from the bare selfie with every step up to it, so none waits for another. Counts as one scan.
 */
async function steps(b: Body, userId: string) {
  const canvas = b.canvas === true; // step 0, the blank canvas (app 1.1 and later)
  const total = stepCount(b.lookId, canvas);
  if (!total) throw new HttpError(400, `Unknown look "${b.lookId}"`);
  const wanted = Array.isArray(b.stepIndexes)
    ? [...new Set(b.stepIndexes.map(Number))].filter((i) => Number.isInteger(i) && i >= 0 && i < total)
    : Array.from({ length: total }, (_, i) => i);
  if (wanted.length === 0) throw new HttpError(400, 'No steps to make');
  const refs = await references(b, userId);
  const imageUrl = await verify(b.imageUrl, userId);
  const prompts = wanted.map((i) => buildStepsSoFarPrompt(b.lookId, i, b.undertone, b.custom, refs.length, canvas));
  if (prompts.some((p) => !p)) throw new HttpError(400, 'Describe the look or add a reference photo first.');
  await checkLimit(userId);
  const results = await Promise.allSettled(prompts.map((p) => runEdit([imageUrl, ...refs], p!)));
  const urls: (string | null)[] = Array(total).fill(null);
  const errors: Record<number, string> = {};
  await Promise.all(
    results.map(async (r, k) => {
      const i = wanted[k];
      if (r.status === 'fulfilled') urls[i] = await sign(r.value, userId);
      else errors[i] = r.reason instanceof Error ? r.reason.message : 'Something went wrong';
    }),
  );
  // Nothing made: report why (and don't count it). Otherwise the whole set is one scan.
  if (results.every((r) => r.status === 'rejected')) {
    const first = (results[0] as PromiseRejectedResult).reason;
    throw first instanceof HttpError ? first : new HttpError(502, String(first));
  }
  await recordScan(userId, 'steps', b.lookId);
  return { urls, errors };
}

// ── Scans: each look, or each set of step photos, counts once ──

const admin = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
// Scans a week (the last 7 days, rolling). Keep in step with LEVELS in src/iap.ts:
// Plus = baddies.plus.*; Pro = baddies.pro.* (and its gift), the old baddies.max.* IDs, and Lifetime.
// Starter is no longer sold.
const weeklyFor = (productId: string) =>
  productId.startsWith('baddies.pro.') || productId.startsWith('baddies.max.') || productId === 'baddies.lifetime' ? 7
  : productId.startsWith('baddies.plus.') ? 3
  : productId.startsWith('baddies.starter.') ? 1
  : 0;

/** The caller's weekly allowance (from their best active purchase) and how much of it they've used. */
async function usage(userId: string): Promise<{ limit: number; used: number }> {
  const db = admin();
  // The highest level among the caller's active purchases.
  const { data: subs } = await db
    .from('subscriptions')
    .select('product_id')
    .eq('user_id', userId)
    .is('revoked_at', null)
    .gt('access_until', new Date().toISOString()); // paid through, or in the billing grace period
  const limit = Math.max(0, ...(subs ?? []).map((s) => weeklyFor(s.product_id)));
  if (!limit) return { limit: 0, used: 0 };
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const { count } = await db
    .from('glam_scans')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .neq('look_id', GLOW_UP) // the one-time glow-up doesn't use up a scan
    .gte('created_at', since.toISOString());
  return { limit, used: count ?? 0 };
}

async function checkLimit(userId: string) {
  const { limit, used } = await usage(userId);
  if (!limit) throw new HttpError(403, 'Glam needs Premium.');
  if (used >= limit) {
    throw new HttpError(429, `You've used your ${limit} scan${limit === 1 ? '' : 's'} for this week. Upgrade for more, or try again in a few days.`);
  }
}

async function recordScan(userId: string, kind: 'look' | 'steps', lookId: unknown) {
  const { error } = await admin().from('glam_scans').insert({ user_id: userId, kind, look_id: String(lookId ?? '') });
  if (error) console.error('[tryon] recordScan', error.message);
}

/** The custom look's reference photos: urls this function issued to the caller, at most MAX_REFERENCES. */
async function references(b: Body, userId: string): Promise<string[]> {
  if (b.referenceUrls == null) return [];
  if (b.lookId !== CUSTOM_ID) throw new HttpError(400, 'Reference photos are only for your own style');
  if (!Array.isArray(b.referenceUrls) || b.referenceUrls.length > MAX_REFERENCES) {
    throw new HttpError(400, `Add up to ${MAX_REFERENCES} reference photos`);
  }
  return Promise.all(b.referenceUrls.map((u) => verify(u, userId)));
}

// ── Higgsfield ──

async function hf(path: string, init: RequestInit = {}) {
  const res = await fetch(path.startsWith('http') ? path : HF + path, {
    ...init,
    headers: { Authorization: `Key ${KEY_ID}:${KEY_SECRET}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const text = await res.text();
  let body: Record<string, any> = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    // non-JSON error page
  }
  if (!res.ok) throw new HttpError(res.status === 401 ? 500 : 502, `Higgsfield ${res.status}: ${body.detail ?? text.slice(0, 200)}`);
  return body;
}

async function uploadSelfie(imageBase64: unknown, mimeType: unknown): Promise<string> {
  if (typeof imageBase64 !== 'string' || !imageBase64) throw new HttpError(400, 'Missing imageBase64');
  if (imageBase64.length > MAX_BASE64) throw new HttpError(413, 'Photo too large');
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = Uint8Array.from(atob(imageBase64), (c) => c.charCodeAt(0));
  } catch {
    throw new HttpError(400, 'imageBase64 is not valid base64');
  }
  const contentType = typeof mimeType === 'string' && ALLOWED_TYPES.has(mimeType) ? mimeType : 'image/jpeg';
  const { public_url, upload_url, upload_headers } = await hf('/files/generate-upload-url', {
    method: 'POST',
    body: JSON.stringify({ content_type: contentType }),
  });
  // Presigned URL: send only the headers Higgsfield gave us, never our credentials.
  const put = await fetch(upload_url, { method: 'PUT', headers: upload_headers, body: bytes });
  if (!put.ok) throw new HttpError(502, `Upload failed (${put.status})`);
  return public_url as string;
}

/** imageUrls[0] is the photo being edited; any others are references. */
async function runEdit(imageUrls: string[], prompt: string): Promise<string> {
  const job = await hf(`/${MODEL}`, {
    method: 'POST',
    body: JSON.stringify({
      prompt,
      negative_prompt: NEGATIVE_PROMPT,
      image_urls: imageUrls,
      resolution: '1k',
      aspect_ratio: '3:4',
    }),
  });
  const deadline = Date.now() + JOB_TIMEOUT_MS;
  let delay = 2000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(delay * 1.3, 5000);
    const s = await hf(job.status_url);
    if (s.status === 'completed') {
      const url = s.images?.[0]?.url;
      if (!url) throw new HttpError(502, 'Higgsfield returned no image');
      return url as string;
    }
    if (s.status === 'nsfw') throw new HttpError(422, 'The photo was rejected by content moderation. Try a different selfie.');
    if (s.status === 'failed' || s.status === 'canceled') throw new HttpError(502, `Generation ${s.status}${s.error ? `: ${s.error}` : ''}`);
  }
  throw new HttpError(504, 'Timed out waiting for Higgsfield. Please try again.');
}

// ── Issued-image signatures ──

let hmacKey: Promise<CryptoKey> | undefined;
function key() {
  hmacKey ??= crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`tryon-issued:${KEY_SECRET}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
  return hmacKey;
}

const toB64Url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function mac(url: string, userId: string) {
  return toB64Url(await crypto.subtle.sign('HMAC', await key(), new TextEncoder().encode(`${userId}\n${url}`)));
}

async function sign(url: string, userId: string) {
  return `${url.split('#')[0]}#t=${await mac(url.split('#')[0], userId)}`;
}

/** Returns the bare url if it was issued to this user, else throws. */
async function verify(imageUrl: unknown, userId: string): Promise<string> {
  if (typeof imageUrl !== 'string') throw new HttpError(400, 'Missing imageUrl');
  const [url, fragment = ''] = imageUrl.split('#');
  const given = new URLSearchParams(fragment).get('t') ?? '';
  const expected = await mac(url, userId);
  if (!url.startsWith('https://') || !timingSafeEqual(given, expected)) {
    throw new HttpError(400, 'Unknown imageUrl. Upload the photo with /upload first.');
  }
  return url;
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
