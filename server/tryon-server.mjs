// Tiny proxy between the app and Higgsfield so the API secret never ships in the app.
// Local development only: release builds use the `tryon` Supabase Edge Function (supabase/functions/tryon).
// Run:  node server/tryon-server.mjs   (reads the root .env.local, then server/.env)
//
// POST /try-on  { imageBase64, mimeType, lookId, undertone, custom?, referenceUrls? }  ->  { url }  (custom: text for lookId "custom")
//   referenceUrls: up to 3 makeup reference photos for lookId "custom", each uploaded first with /upload.
// POST /upload { imageBase64, mimeType }  ->  { url }
// POST /step   { imageUrl, lookId, stepIndex, undertone, custom?, referenceUrls? }  ->  { url }
//   Applies one tutorial step on top of imageUrl (the selfie, or the previous step's result).
// GET  /health  ->  { ok, configured }

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { buildPrompt, buildStepPrompt, CUSTOM_ID, GLOW_UP_PROMPT, MAX_REFERENCES, NEGATIVE_PROMPT } from '../supabase/functions/_shared/looks.mjs';

loadEnv(new URL('../.env.local', import.meta.url));
loadEnv(new URL('./.env', import.meta.url));

const PORT = Number(process.env.PORT || 8787);
const HF = 'https://api.higgsfield.ai';
const MODEL = 'alibaba/qwen-image-3/edit';
const KEY_ID = process.env.HF_API_KEY_ID;
const KEY_SECRET = process.env.HF_API_KEY_SECRET;
const configured = Boolean(KEY_ID && KEY_SECRET);
const MAX_BODY = 15 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

// Only images this server uploaded or got back from Higgsfield may be fed to /step,
// so the endpoint can't be used to edit arbitrary pictures on your credits.
const issued = new Set();
const issue = (url) => {
  issued.add(url);
  if (issued.size > 5000) issued.delete(issued.values().next().value);
  return url;
};

const authHeaders = () => ({ Authorization: `Key ${KEY_ID}:${KEY_SECRET}` });

async function hf(path, init = {}) {
  const res = await fetch(path.startsWith('http') ? path : HF + path, {
    ...init,
    headers: { ...authHeaders(), 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : {};
  if (!res.ok) throw httpError(res.status === 401 ? 500 : 502, `Higgsfield ${res.status}: ${body.detail ?? text}`);
  return body;
}

async function uploadImage(bytes, contentType) {
  const { public_url, upload_url, upload_headers } = await hf('/files/generate-upload-url', {
    method: 'POST',
    body: JSON.stringify({ content_type: contentType }),
  });
  // Presigned URL: send only the headers Higgsfield gave us, never our credentials.
  const put = await fetch(upload_url, { method: 'PUT', headers: upload_headers, body: bytes });
  if (!put.ok) throw httpError(502, `Upload failed (${put.status})`);
  return issue(public_url);
}

async function runEdit(imageUrls, prompt) {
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
  const deadline = Date.now() + 3 * 60_000;
  let delay = 2000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(delay * 1.3, 6000);
    const s = await hf(job.status_url);
    if (s.status === 'completed') {
      const url = s.images?.[0]?.url;
      if (!url) throw httpError(502, 'Higgsfield returned no image');
      return issue(url);
    }
    if (s.status === 'nsfw') throw httpError(422, 'The photo was rejected by content moderation. Try a different selfie.');
    if (s.status === 'failed' || s.status === 'canceled') throw httpError(502, `Generation ${s.status}${s.error ? `: ${s.error}` : ''}`);
  }
  throw httpError(504, 'Timed out waiting for Higgsfield');
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true, configured });
    const routes = { '/try-on': tryOn, '/upload': upload, '/step': step, '/glow-up': glowUp };
    const handler = req.method === 'POST' && routes[req.url];
    if (!handler) return send(res, 404, { error: 'Not found' });
    if (!configured) return send(res, 503, { error: 'Server is missing HF_API_KEY_ID / HF_API_KEY_SECRET in .env.local' });

    send(res, 200, await handler(JSON.parse(await readBody(req))));
  } catch (err) {
    console.error('[try-on]', err.message);
    send(res, err.status || 500, { error: err.message || 'Something went wrong' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Try-on server on http://0.0.0.0:${PORT} (Higgsfield ${configured ? 'configured' : 'NOT configured'})`);
});

async function tryOn({ imageBase64, mimeType, lookId, undertone, custom, referenceUrls }) {
  const refs = references(lookId, referenceUrls);
  const prompt = buildPrompt(lookId, undertone, custom, refs.length);
  if (!prompt) throw httpError(400, `Unknown look "${lookId}"`);
  const started = Date.now();
  const url = await runEdit([await uploadSelfie(imageBase64, mimeType), ...refs], prompt);
  console.log(`[try-on] ${lookId} done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  return { url };
}

async function glowUp({ imageBase64, mimeType }) {
  return { url: await runEdit([await uploadSelfie(imageBase64, mimeType)], GLOW_UP_PROMPT) };
}

async function upload({ imageBase64, mimeType }) {
  return { url: await uploadSelfie(imageBase64, mimeType) };
}

async function step({ imageUrl, lookId, stepIndex, undertone, custom, referenceUrls }) {
  const refs = references(lookId, referenceUrls);
  const prompt = buildStepPrompt(lookId, Number(stepIndex), undertone, custom, refs.length);
  if (!prompt) throw httpError(400, `Unknown step ${stepIndex} of look "${lookId}"`);
  if (!issued.has(imageUrl)) throw httpError(400, 'Unknown imageUrl. Upload the photo with /upload first.');
  const started = Date.now();
  const url = await runEdit([imageUrl, ...refs], prompt);
  console.log(`[step] ${lookId} #${Number(stepIndex) + 1} done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  return { url };
}

function references(lookId, referenceUrls) {
  if (referenceUrls == null) return [];
  if (lookId !== CUSTOM_ID) throw httpError(400, 'Reference photos are only for your own style');
  if (!Array.isArray(referenceUrls) || referenceUrls.length > MAX_REFERENCES) {
    throw httpError(400, `Add up to ${MAX_REFERENCES} reference photos`);
  }
  for (const u of referenceUrls) {
    if (!issued.has(u)) throw httpError(400, 'Unknown reference photo. Upload it with /upload first.');
  }
  return referenceUrls;
}

function uploadSelfie(imageBase64, mimeType = 'image/jpeg') {
  if (typeof imageBase64 !== 'string' || !imageBase64) throw httpError(400, 'Missing imageBase64');
  return uploadImage(Buffer.from(imageBase64, 'base64'), ALLOWED_TYPES.has(mimeType) ? mimeType : 'image/jpeg');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(httpError(413, 'Photo too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function send(res, status, body) {
  if (res.headersSent) return;
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function loadEnv(url) {
  try {
    for (const line of readFileSync(url, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    // no .env file
  }
}
