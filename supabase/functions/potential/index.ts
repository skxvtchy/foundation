// Potential: reads a bare-faced selfie and scores natural skin and features, each as a percentage
// (100 = nothing to improve) with a short status and a comment on how to improve it.
// Uses Claude's vision. The Anthropic key lives only here, as a Supabase secret:
//   supabase secrets set ANTHROPIC_API_KEY=...
//
// POST /functions/v1/potential  { imageBase64, mimeType }  ->  { overall, features, summary }
//
// Like tryon, every call needs a signed-in user with an active subscription.

import Anthropic from 'npm:@anthropic-ai/sdk';
import { zodOutputFormat } from 'npm:@anthropic-ai/sdk/helpers/zod';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod';
import { cors, HttpError, json } from '../_shared/apple.ts';

const MAX_BASE64 = 15 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const configured = Boolean(Deno.env.get('ANTHROPIC_API_KEY'));

/** What's scored, in the order the app shows it, with what the two ends look like. Keep the keys in step with src/potential.ts. */
const FEATURES = {
  sensitivity: 'Sensitivity: sensitive, balanced or resistant',
  acne: 'Acne tendency: breakout-prone or rarely breaks out',
  pores: 'Pore visibility: barely visible or enlarged',
  texture: 'Texture: smooth, uneven or rough',
  redness: 'Redness: none, occasional or persistent',
  pigmentation: 'Pigmentation: even tone or dark spots',
  firmness: 'Skin firmness: firm or loss of elasticity',
  fine_lines: 'Fine lines: none, mild or noticeable',
  radiance: 'Dullness: radiant or dull',
  blackheads: 'Blackheads: none, occasional or frequent',
  under_eyes: 'Under-eye appearance: bright, or dark circles or puffiness',
  barrier: 'Barrier health: healthy or compromised (flaking, tightness, irritation)',
  clarity: 'Skin clarity: clear or blemish-prone',
  sun_damage: 'Sun damage: minimal or visible',
  hydration: 'Dehydration: hydrated or lacking water',
  eyebrows: 'Eyebrows: groomed, full and shaped, or sparse and untidy',
  eyelashes: 'Eyelashes: healthy and full, or thin and sparse',
  lips: 'Lips: smooth and hydrated, or dry and chapped',
} as const;
type Key = keyof typeof FEATURES;
const KEYS = Object.keys(FEATURES) as Key[];

const Score = z.object({
  /** Which feature this is: one entry per key. (A list, not 18 named fields: that schema is too big for structured output.) */
  key: z.enum(KEYS as [Key, ...Key[]]),
  /** 0 to 100; 100 means nothing to improve. */
  score: z.number(),
  /** One to three words, e.g. "Balanced", "Mild", "Slightly dry". */
  status: z.string(),
  /** One sentence: what to do to improve it, or why it's already great. */
  comment: z.string(),
});
const Rating = z.object({
  /** False when the photo has no clear, front-facing face. */
  face_found: z.boolean(),
  features: z.array(Score),
  /** Two sentences at most: the biggest wins. */
  summary: z.string(),
});

const SYSTEM = `You are an experienced skin therapist inside a beauty app. You look at one selfie of someone's
natural, bare skin and estimate, as accurately as the photo allows, how healthy each of these looks today:

${KEYS.map((k) => `- ${k}: ${FEATURES[k]}`).join('\n')}

How to look:
- Go zone by zone before scoring: forehead, between the brows, nose, cheeks, chin and jaw, under-eyes,
  brows, lashes, lips. Base every score on what is actually visible, not on what is typical.
- Allow for the photo: warm or dim light, filters, blur and distance can hide or fake redness, texture and
  pores. Don't mark down for lighting; don't give credit for smoothness a filter or blur may be creating.
- Some things (sensitivity, barrier, hydration, firmness) only show indirectly, through flaking, tightness
  lines, redness patterns, sheen and bounce. Score them from those signs; if there are no signs either
  way, stay near 80 and use the status "Hard to tell".

Score from 0 to 100, where 100 means nothing to improve. Use these bands so scores mean the same thing
from photo to photo:
- 95-100: flawless here; nothing visible to work on.
- 85-94: very good; a minor, barely noticeable issue.
- 70-84: good; a mild issue you can see if you look.
- 50-69: a moderate issue, clearly visible at a normal distance.
- 30-49: a significant issue, prominent across a large area.
- 0-29: severe; the issue dominates this part of the face.
Use the full range honestly: don't round up to be nice, and don't mark down for things you can't see.

"status" is one to three plain words for where it is now (e.g. "Balanced", "Mild redness", "Slightly
dry"). "comment" is one sentence: under 95, the most useful thing to do (a habit, ingredient or treatment
type, never a brand); at 95 or above, a short note of praise. Be kind, specific and honest.
Never mention weight, age, race or face shape, and never compare them to anyone.
If makeup covers the skin, judge what you can see and say so in the summary.
If there's no clear front-facing face, set face_found to false and use 0 for every score.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    if (req.method !== 'POST') throw new HttpError(404, 'Not found');
    await premiumCaller(req);
    if (!configured) throw new HttpError(503, 'Potential is not set up yet (missing ANTHROPIC_API_KEY).');
    const body = (await req.json().catch(() => null)) as { imageBase64?: unknown; mimeType?: unknown } | null;
    const data = typeof body?.imageBase64 === 'string' ? body.imageBase64 : '';
    const mime = typeof body?.mimeType === 'string' ? body.mimeType.replace('image/jpg', 'image/jpeg') : '';
    if (!data || data.length > MAX_BASE64) throw new HttpError(400, 'Send one photo under 10 MB.');
    if (!ALLOWED_TYPES.has(mime)) throw new HttpError(400, 'Send a JPEG, PNG or WebP photo.');
    return json(200, await rate(data, mime as 'image/jpeg' | 'image/png' | 'image/webp'));
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status >= 500) console.error('[potential]', e);
    return json(status, { error: e instanceof Error ? e.message : 'Something went wrong' });
  }
});

async function rate(data: string, mediaType: 'image/jpeg' | 'image/png' | 'image/webp') {
  const client = new Anthropic();
  let response;
  try {
    response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      // Medium effort: enough care to read each zone of the face before scoring.
      output_config: { effort: 'medium', format: zodOutputFormat(Rating) },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data } },
            { type: 'text', text: 'Score this selfie using the bands. Give one entry in features for every key, in order.' },
          ],
        },
      ],
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'Lots of scans right now. Try again in a minute.');
    if (e instanceof Anthropic.APIError) throw new HttpError(502, `The scan service failed (${e.status}).`);
    throw e;
  }
  if (response.stop_reason === 'refusal') throw new HttpError(422, 'This photo couldn’t be scanned. Try a clear, front-facing selfie.');
  const r = response.parsed_output;
  if (!r) throw new HttpError(502, 'The scan came back incomplete. Try again.');
  if (!r.face_found) throw new HttpError(422, 'No face found. Try a clear, front-facing selfie in good light.');

  const byKey = new Map(r.features.map((f) => [f.key, f]));
  if (KEYS.some((k) => !byKey.has(k))) throw new HttpError(502, 'The scan came back incomplete. Try again.');
  const features = KEYS.map((key) => {
    const f = byKey.get(key)!;
    return { key, score: Math.round(Math.min(100, Math.max(0, f.score))), status: f.status.trim(), comment: f.comment.trim() };
  });
  // Overall: how close you are to your potential, the average of every score.
  const overall = Math.round(features.reduce((sum, f) => sum + f.score, 0) / features.length);
  return { overall, features, summary: r.summary.trim() };
}

/** The caller's user id, if they're signed in and have an active subscription. */
async function premiumCaller(req: Request): Promise<string> {
  const authorization = req.headers.get('Authorization') ?? '';
  const jwt = authorization.replace(/^Bearer /, '');
  if (!jwt) throw new HttpError(401, 'Sign in to scan your potential.');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? '';
  const asUser = createClient(Deno.env.get('SUPABASE_URL')!, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: user, error: userError } = await asUser.auth.getUser(jwt);
  if (userError || !user.user) throw new HttpError(401, 'Sign in to scan your potential.');
  const { data: active, error } = await asUser.rpc('has_active_subscription');
  if (error) throw new HttpError(500, `Subscription check failed: ${error.message}`);
  if (active !== true) throw new HttpError(403, 'Potential is a Premium feature.');
  return user.user.id;
}
