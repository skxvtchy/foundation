// "Submit a product": when a search in the Shop finds nothing, the app asks this function to look
// the product up on Amazon (SerpApi's Amazon engine). Results not in beauty_products yet are added
// there (one row per ASIN, so nothing is added twice), and the matches come back for the Shop.
// The SerpApi key lives only here, as a Supabase secret:
//   supabase secrets set SERPAPI_KEY=...
//
// POST /functions/v1/amazon-add  { query }  ->  { products: Row[], added: number }
//
// New products then get their ingredients from their Amazon pages, after the answer is sent (one more
// SerpApi search each).
//
// Signed-in users only, at most DAILY_LIMIT searches each per day.

import { admin, callerId, cors, HttpError, json } from '../_shared/apple.ts';
import { readIngredients } from '../_shared/ingredients.mjs';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

const SERPAPI = 'https://serpapi.cloudsway.net';
const API = `${SERPAPI}/search.json`;
// Our Amazon Associates tracking ID (same as AMAZON_TAG in src/amazon.ts).
const AMAZON_TAG = 'novicaxne-20';
const MAX_RESULTS = 8;
const DAILY_LIMIT = 20;
// Ingredient lookups stop when this few SerpApi searches are left, so finding products keeps working.
const SEARCH_RESERVE = 30;
// Same columns as LIST_FIELDS in src/beautyProducts.ts.
const LIST_FIELDS = 'code,name,brand,app_category,category,quantity,image_url';

type Result = {
  asin?: string;
  title?: string;
  thumbnail?: string;
  sponsored?: boolean;
  rating?: number;
  reviews?: number;
};
type Search = { error?: string; organic_results?: Result[]; filters?: Record<string, { name?: string }[]> };

// ".../I/71IWJhOG57L._AC_UL320_.jpg" -> ".../I/71IWJhOG57L.jpg" (the full-size front photo)
const fullImage = (url: string) => url.replace(/\._[^/]*_\.(jpg|png|webp)$/, '.$1');
const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").trim();

async function amazon(query: string): Promise<Search> {
  const key = Deno.env.get('SERPAPI_KEY');
  if (!key) throw new HttpError(503, 'Product lookup is not set up yet');
  const qs = new URLSearchParams({ engine: 'amazon', k: query, amazon_domain: 'amazon.com', api_key: key });
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(`${API}?${qs}`, { signal: AbortSignal.timeout(40_000) });
      const data = (await r.json()) as Search;
      if (data.error) {
        // SerpApi says "no results" as an error.
        if (/hasn't returned any results/i.test(data.error)) return { organic_results: [] };
        throw new HttpError(502, 'Amazon search failed');
      }
      return data;
    } catch (e) {
      if (e instanceof HttpError || attempt === 1) throw e instanceof HttpError ? e : new HttpError(504, 'Amazon search timed out');
    }
  }
}

/** Fills in the ingredients of products just added. Any that can't be read simply stay empty. */
async function addIngredients(db: ReturnType<typeof admin>, asins: string[]) {
  const key = Deno.env.get('SERPAPI_KEY')!;
  const account = await fetch(`${SERPAPI}/account.json?${new URLSearchParams({ api_key: key })}`, { signal: AbortSignal.timeout(10_000) });
  const left = Number((await account.json()).total_searches_left);
  if (!(left > SEARCH_RESERVE)) return console.warn('Ingredients skipped: searches left', left);
  await Promise.all(
    asins.slice(0, left - SEARCH_RESERVE).map(async (asin) => {
      try {
        const qs = new URLSearchParams({ engine: 'amazon_product', asin, amazon_domain: 'amazon.com', api_key: key });
        const r = await fetch(`${API}?${qs}`, { signal: AbortSignal.timeout(60_000) });
        const found = readIngredients((await r.json()).important_information);
        if (!found) return;
        const { error } = await db.from('beauty_products').update(found).eq('asin', asin).eq('ingredients_text', '');
        if (error) console.error('Ingredients not saved', asin, error.message);
      } catch (e) {
        // The name only: a fetch error's message can hold the URL, and so the key.
        console.error('Ingredients lookup failed', asin, e instanceof Error ? e.name : '');
      }
    }),
  );
}

/** Amazon results carry no brand field: it's the longest brand from the search's own brand filters that starts the title. */
function brandOf(title: string, brands: string[]): string {
  const t = norm(title);
  return brands.filter((b) => t.startsWith(norm(b) + ' ') || t === norm(b)).sort((a, b) => b.length - a.length)[0] ?? '';
}

// Amazon's real store domains only (look-alikes such as amazon.example.com are just other shops).
const AMAZON_HOST = /(^|\.)amazon\.(com|ca|com\.mx|com\.br|co\.uk|de|fr|it|es|nl|se|pl|com\.be|ie|com\.tr|ae|sa|eg|in|sg|com\.au|co\.jp|cn)$/i;
// Amazon's own short-link hosts (the only ones we follow, so this can't be pointed elsewhere).
const SHORT_HOST = /^(amzn\.to|a\.co|amzn\.eu|amzn\.asia)$/i;
const ASIN_IN_PATH = /\/(?:dp|gp\/product|gp\/aw\/d|product)\/([A-Z0-9]{10})(?:[/?]|$)/i;

/** A link pasted into the search box, if there is one. */
function linkIn(text: string): URL | null {
  const raw = text.match(/https?:\/\/\S+/i)?.[0] ?? (/^(www\.)?(amazon\.|amzn\.|a\.co\/)/i.test(text) ? `https://${text}` : null);
  if (!raw) return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

const isAmazonLink = (url: URL) => AMAZON_HOST.test(url.hostname) || SHORT_HOST.test(url.hostname);

/** The product's ASIN from an Amazon link (full or short). */
async function asinFromLink(link: URL): Promise<string> {
  let url = link;
  // Short links: follow Amazon's own redirects (a few hops at most) to the product page.
  for (let hop = 0; hop < 4 && SHORT_HOST.test(url.hostname); hop++) {
    const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8_000) }).catch(() => null);
    const next = r?.headers.get('location');
    await r?.body?.cancel();
    if (!next) break;
    url = new URL(next, url);
  }
  if (!AMAZON_HOST.test(url.hostname)) throw new HttpError(400, 'That short link doesn’t lead to an Amazon product.');
  const asin = url.pathname.match(ASIN_IN_PATH)?.[1]?.toUpperCase();
  if (!asin) throw new HttpError(400, 'Paste the link to one product (its page on Amazon), not a search or list.');
  return asin;
}

// ── Any other shop's link: read the page's name and photo for a personal (private) product ──

const MAX_PAGE_BYTES = 1_000_000;

/** Only public web hosts: no IP addresses, localhost or internal names, no unusual ports. */
function publicHost(url: URL): boolean {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  if (url.username || url.password || (url.port && url.port !== '80' && url.port !== '443')) return false;
  const h = url.hostname.toLowerCase();
  if (!h.includes('.') || h.includes(':') || /^[\d.]+$/.test(h) || h.startsWith('[')) return false;
  return !/(^|\.)(localhost|local|internal|intranet|lan|home|corp|arpa)$/.test(h);
}

const PRIVATE_V4 = /^(0|10|127|169\.254|172\.(1[6-9]|2\d|3[01])|192\.168|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./;

/** Refuses hosts whose addresses are private (best effort: skipped where DNS lookups aren't available). */
async function resolvesPublic(host: string): Promise<boolean> {
  try {
    const v4 = await Deno.resolveDns(host, 'A').catch(() => [] as string[]);
    const v6 = await Deno.resolveDns(host, 'AAAA').catch(() => [] as string[]);
    if (v4.some((ip) => PRIVATE_V4.test(ip + '.'))) return false;
    if (v6.some((ip) => /^(::1?$|f[cd]|fe[89ab])/i.test(ip))) return false;
    return v4.length + v6.length > 0;
  } catch {
    return true;
  }
}

const decode = (t: string) =>
  t.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/\s+/g, ' ').trim();

function meta(html: string, names: string[]): string | null {
  for (const n of names) {
    const tag = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*>`, 'i'))?.[0];
    const content = tag?.match(/content=["']([^"']*)["']/i)?.[1];
    if (content?.trim()) return decode(content);
  }
  return null;
}

/** Drops tracking parameters from a shop link. */
function cleanLink(url: URL): string {
  const u = new URL(url);
  u.hash = '';
  for (const k of [...u.searchParams.keys()]) {
    if (/^(utm_|fbclid|gclid|msclkid|mc_|igshid|ref$|ref_|_ga|srsltid)/i.test(k)) u.searchParams.delete(k);
  }
  return u.toString();
}

/** The product's name, brand and photo from its page (Open Graph tags, else the page title). */
async function readProductPage(link: URL) {
  let url = link;
  let res: Response | null = null;
  for (let hop = 0; hop < 4; hop++) {
    if (!publicHost(url) || !(await resolvesPublic(url.hostname))) throw new HttpError(400, 'That link can’t be opened. Paste a link to a product page.');
    res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BaddiesBot/1.0)', Accept: 'text/html' },
    }).catch(() => null);
    const next = res && res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!next) break;
    await res?.body?.cancel();
    url = new URL(next, url);
  }
  if (!res?.ok || !/text\/html/i.test(res.headers.get('content-type') ?? '')) {
    await res?.body?.cancel();
    throw new HttpError(400, 'Couldn’t open that page. Try the product’s Amazon link instead.');
  }
  // Read only the start of the page: the tags we need are in <head>.
  const reader = res.body!.getReader();
  let html = '';
  const dec = new TextDecoder();
  while (html.length < MAX_PAGE_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    html += dec.decode(value, { stream: true });
    if (/<\/head>/i.test(html)) break;
  }
  await reader.cancel().catch(() => {});

  const name = (meta(html, ['og:title', 'twitter:title']) ?? decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '')).slice(0, 120);
  if (!name) throw new HttpError(400, 'Couldn’t find a product on that page. Try the product’s Amazon link instead.');
  const brand = (meta(html, ['product:brand', 'og:brand', 'brand']) ?? '').slice(0, 60);
  let imageUrl: string | null = null;
  const img = meta(html, ['og:image:secure_url', 'og:image', 'twitter:image']);
  if (img) {
    try {
      const u = new URL(img, url);
      if (u.protocol === 'https:') imageUrl = u.toString();
    } catch {
      // No usable photo.
    }
  }
  return { name, brand, imageUrl, link: cleanLink(url) };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const userId = await callerId(req);
    const body = await req.json().catch(() => ({}));
    const text = typeof body.query === 'string' ? body.query.replace(/\s+/g, ' ').trim().slice(0, 2000) : '';
    // A pasted link: Amazon ones look up exactly that product (by its ASIN); any other shop's page
    // becomes a personal product (sent back, never added to the shop).
    const link = linkIn(text);
    const linkAsin = link && isAmazonLink(link) ? await asinFromLink(link) : null;
    const query = linkAsin ?? text;
    if (!link && (query.length < 2 || query.length > 80)) throw new HttpError(400, 'Type the product’s name, or paste its link');

    const db = admin();
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await db.from('product_lookups').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', since);
    if ((count ?? 0) >= DAILY_LIMIT) throw new HttpError(429, 'You’ve looked up a lot of products today. Try again tomorrow.');

    if (link && !linkAsin) {
      const page = await readProductPage(link);
      const { data: cat } = await db.rpc('beauty_app_category', { p_name: page.name, p_category: null, p_categories: [] });
      await db.from('product_lookups').insert({ user_id: userId, query: page.link.slice(0, 200), added: 0 });
      return json(200, { products: [], added: 0, personal: { ...page, category: typeof cat === 'string' ? cat : null } });
    }

    // Already in the shop: no Amazon search needed.
    if (linkAsin) {
      const { data: hit } = await db.from('beauty_products').select(LIST_FIELDS).eq('asin', linkAsin).maybeSingle();
      if (hit) return json(200, { products: [hit], added: 0 });
    }

    const data = await amazon(query);
    const brands = [...(data.filters?.brands ?? []), ...(data.filters?.top_brands ?? [])].map((b) => b.name ?? '').filter(Boolean);
    const seen = new Set<string>();
    const picks: Result[] = [];
    for (const r of data.organic_results ?? []) {
      if (!r.asin || !r.title?.trim() || !r.thumbnail || (r.sponsored && !linkAsin) || seen.has(r.asin)) continue;
      if (linkAsin && r.asin.toUpperCase() !== linkAsin) continue;
      // The same product in another size shares its reviews: keep the first.
      if (r.reviews && picks.some((p) => p.reviews === r.reviews && p.rating === r.rating)) continue;
      seen.add(r.asin);
      picks.push(r);
      if (picks.length === MAX_RESULTS) break;
    }

    const asins = picks.map((r) => r.asin!);
    let added = 0;
    if (asins.length) {
      const { data: have, error: haveErr } = await db.from('beauty_products').select('asin').in('asin', asins);
      if (haveErr) throw new HttpError(500, haveErr.message);
      const existing = new Set((have ?? []).map((h) => h.asin as string));
      const rows = picks
        .filter((r) => !existing.has(r.asin!))
        .map((r) => ({
          code: r.asin!,
          asin: r.asin!,
          name: r.title!.trim(),
          brand: brandOf(r.title!, brands),
          // No shelf label: the app category comes from the name (public.beauty_app_category).
          category: null,
          categories: [],
          ingredients_text: '',
          image_url: fullImage(r.thumbnail!),
          source_image_url: r.thumbnail!,
          source_url: `https://www.amazon.com/dp/${r.asin}`,
          link: `https://www.amazon.com/dp/${r.asin}?tag=${AMAZON_TAG}`,
        }));
      if (rows.length) {
        const { error } = await db.from('beauty_products').upsert(rows, { onConflict: 'asin', ignoreDuplicates: true });
        if (error) throw new HttpError(500, error.message);
        added = rows.length;
        EdgeRuntime.waitUntil(
          addIngredients(db, rows.map((r) => r.asin)).catch((e) => console.error('Ingredients failed', e instanceof Error ? e.name : '')),
        );
      }
    }
    await db.from('product_lookups').insert({ user_id: userId, query, added });

    if (!asins.length) return json(200, { products: [], added: 0 });
    const { data: found, error } = await db.from('beauty_products').select(LIST_FIELDS).in('asin', asins);
    if (error) throw new HttpError(500, error.message);
    // In Amazon's order (best match first).
    const byCode = new Map((found ?? []).map((p) => [p.code as string, p]));
    return json(200, { products: asins.map((a) => byCode.get(a)).filter(Boolean), added });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return json(status, { error: e instanceof Error ? e.message : 'Something went wrong' });
  }
});
