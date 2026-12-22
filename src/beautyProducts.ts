import { FunctionsHttpError } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Category } from './data/products';
import { isSupabaseConfigured, supabase } from './lib/supabase';

/**
 * The full product catalog (Open Beauty Facts, ~26k products with ingredient lists), read from
 * Supabase's beauty_products table a page at a time. In the app its products have ids like
 * "obf:<barcode>", so they never clash with the curated catalog's ids.
 */
export type BeautyProduct = {
  id: string;
  code: string;
  name: string;
  brand: string;
  category: Category;
  /** Open Beauty Facts' own category, e.g. "Shampoos". */
  sourceCategory: string | null;
  quantity: string | null;
  ingredientsText: string;
  imageUrl: string | null;
  /** Where to buy it, when one has been added. */
  link: string | null;
  /** The product's Open Beauty Facts page. */
  sourceUrl: string | null;
};

const PREFIX = 'obf:';
export const isBeautyId = (id: string) => id.startsWith(PREFIX);
export const beautyId = (code: string) => PREFIX + code;
const codeOf = (id: string) => id.slice(PREFIX.length);

/** Categories in the Shop's Skincare tab; everything else is Makeup. */
export const SKINCARE_APP_CATEGORIES: Category[] = ['cleanser', 'moisturizer', 'sunscreen', 'primer', 'other'];

const LIST_FIELDS = 'code,name,brand,app_category,category,quantity,image_url';
const FULL_FIELDS = `${LIST_FIELDS},ingredients_text,link,source_url`;

type Row = {
  code: string;
  name: string;
  brand: string;
  app_category: Category | null;
  category: string | null;
  quantity: string | null;
  image_url: string | null;
  ingredients_text?: string;
  link?: string | null;
  source_url?: string | null;
};

const toProduct = (r: Row): BeautyProduct => ({
  id: beautyId(r.code),
  code: r.code,
  name: r.name,
  brand: r.brand,
  category: r.app_category ?? 'other',
  sourceCategory: r.category,
  quantity: r.quantity,
  ingredientsText: r.ingredients_text ?? '',
  imageUrl: r.image_url,
  link: r.link ?? null,
  sourceUrl: r.source_url ?? null,
});

// Products already seen this run, so opening one from the grid shows it straight away.
const seen = new Map<string, BeautyProduct>();

/** Products with this text in their name or brand, as one page, A–Z. */
export async function beautyProductsPage(
  { query, kind }: { query: string; kind: 'skincare' | 'makeup' | 'all' },
  offset: number,
  limit: number,
): Promise<BeautyProduct[]> {
  if (!isSupabaseConfigured) return [];
  // Only products with a photo: the shop is a picture grid.
  let req = supabase.from('beauty_products').select(LIST_FIELDS).neq('name', '').neq('image_url', ''); // also drops rows with no image (null never equals '')
  // Characters that mean something in a PostgREST filter are dropped from the search text.
  const q = query.trim().replace(/[%,()*\\"]/g, ' ').replace(/\s+/g, ' ').trim();
  if (q) req = req.or(`name.ilike."*${q}*",brand.ilike."*${q}*"`);
  else if (kind === 'skincare') req = req.in('app_category', SKINCARE_APP_CATEGORIES);
  else if (kind === 'makeup') req = req.not('app_category', 'in', `(${SKINCARE_APP_CATEGORIES.join(',')})`);
  const { data, error } = await req
    .order('name')
    .order('code')
    .range(offset, offset + limit - 1)
    .returns<Row[]>();
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => {
    const p = toProduct(r);
    if (!seen.has(p.id)) seen.set(p.id, p);
    return p;
  });
}

/**
 * "Submit a product": looks the search up on Amazon (the amazon-add function). Products not in the
 * catalog yet are added for everyone; the matches come back, best first.
 */
/** A product from another shop's link: kept on the person's own list only, never in the shop. */
export type PersonalProduct = { name: string; brand: string; imageUrl: string | null; link: string; category: Category | null };

export async function lookUpOnAmazon(
  query: string,
): Promise<{ products: BeautyProduct[]; added: number; personal: PersonalProduct | null }> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) throw new Error('Sign in to look up new products.');
  const { data, error } = await supabase.functions.invoke('amazon-add', { body: { query } });
  if (error) {
    let message = error.message;
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null);
      if (body?.error) message = body.error;
    }
    if (/Failed to send|fetch/i.test(message)) message = 'Can’t reach the product lookup. Check your connection and try again.';
    throw new Error(message);
  }
  const products = ((data?.products ?? []) as Row[]).map(toProduct);
  for (const p of products) seen.set(p.id, p);
  return { products, added: data?.added ?? 0, personal: (data?.personal as PersonalProduct | undefined) ?? null };
}

const full = new Map<string, BeautyProduct>();

/** One product with its ingredients, by app id ("obf:<barcode>"). */
export async function beautyProduct(id: string): Promise<BeautyProduct | null> {
  if (!isSupabaseConfigured || !isBeautyId(id)) return null;
  const hit = full.get(id);
  if (hit) return hit;
  const { data, error } = await supabase.from('beauty_products').select(FULL_FIELDS).eq('code', codeOf(id)).maybeSingle<Row>();
  if (error || !data) return null;
  const p = toProduct(data);
  full.set(id, p);
  seen.set(id, p);
  return p;
}

/** The product for a "obf:" id: what the grid already had right away, then the full record. */
export function useBeautyProduct(id: string | undefined) {
  const [product, setProduct] = useState<{ id: string; p: BeautyProduct | null } | null>(null);
  useEffect(() => {
    if (!id || !isBeautyId(id)) return;
    let live = true;
    beautyProduct(id).then((p) => live && setProduct({ id, p }));
    return () => {
      live = false;
    };
  }, [id]);
  if (!id || !isBeautyId(id)) return { product: null, loading: false };
  if (product?.id === id) return { product: product.p, loading: false };
  return { product: seen.get(id) ?? null, loading: true };
}

/**
 * Products that share another listing's photo: built-in catalog ids, plus one listing with no photo of
 * its own. Only exact matches belong here; everything else keeps its category icon.
 */
const PHOTO_FROM: Record<string, string> = {
  'cerave-hydrating': 'manual-cerave-hydrating-facial-cleanser',
  'cerave-foaming': '3606000534957',
  'fitme-matte': 'B0169YYGGY',
  'maybelline-age-rewind': 'B004Y9GTOO',
  'elf-camo': 'B07ZQZVMRW',
  'elf-power-grip': 'B09XMYFTB7',
  'elf-instant-lift': 'B00WAJAKOU',
  'elf-no-budge': 'B07MWSXPT1',
  'coty-airspun': 'B0BDW1MN6Y',
  'laura-mercier-loose': 'B08MTVL2W7',
  'nyx-epic-ink': 'B074Y8LM6T',
  'stila-stay-all-day': 'B0031NNE56',
  'rare-soft-pinch': 'amazon-B08L79L91T',
  'laneige-lip-mask': 'B0B9HPYZJH',
  [beautyId('amazon-B01MYEZPC8')]: 'B01MYEZPC8',
};

/** A product's photo: the one given, or the one found by its id (saved copies may have none). */
export function useProductImage(id: string | undefined, image?: string | null): string | null {
  const from = id && PHOTO_FROM[id] ? beautyId(PHOTO_FROM[id]) : id;
  const { product } = useBeautyProduct(image ? undefined : from);
  return image || product?.imageUrl || null;
}
