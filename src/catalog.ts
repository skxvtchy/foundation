import { useEffect, useState } from 'react';
import { Category, Concern, Coverage, PRODUCTS, SkinType, Tier } from './data/products';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { fetchAll } from './paging';

/** A catalog product, as stored in Supabase's products table (the app's built-in list is the fallback). */
export type CatalogProduct = {
  id: string;
  name: string;
  brand: string;
  category: Category;
  tier: Tier;
  skin: SkinType[];
  concerns: Concern[];
  coverage?: Coverage | null;
  beginner: boolean;
  blurb: string;
  /** Full ingredient list in order; null until a verified list has been entered. */
  ingredients: string[] | null;
  /** fragrance-free, vegan, cruelty-free, non-comedogenic, spf… */
  tags: string[];
};

const BUILT_IN: CatalogProduct[] = PRODUCTS.map((p) => ({
  ...p,
  skin: p.skin ?? [],
  concerns: p.concerns ?? [],
  beginner: !!p.beginner,
  ingredients: null,
  tags: [],
}));

let cache: CatalogProduct[] | null = null;
let loading: Promise<CatalogProduct[]> | null = null;

/** Loads the catalog once per app run: Supabase's list, with built-in products filling any gaps. */
export function loadCatalog(): Promise<CatalogProduct[]> {
  if (cache) return Promise.resolve(cache);
  if (!isSupabaseConfigured) return Promise.resolve(BUILT_IN);
  // Read in pages: one request stops at the server's row cap, which a growing catalog would pass.
  loading ??= fetchAll<CatalogProduct>((from, to) =>
    supabase
      .from('products')
      .select('id,name,brand,category,tier,skin,concerns,coverage,beginner,blurb,ingredients,tags')
      .order('name')
      .order('id')
      .range(from, to)
      .returns<CatalogProduct[]>(),
  ).then(
    (remote) => {
      const ids = new Set(remote.map((p) => p.id));
      cache = [...remote, ...BUILT_IN.filter((p) => !ids.has(p.id))];
      return cache;
    },
    () => {
      loading = null;
      return BUILT_IN;
    },
  );
  return loading;
}

export function useCatalog() {
  const [list, setList] = useState<CatalogProduct[]>(cache ?? BUILT_IN);
  useEffect(() => {
    let live = true;
    loadCatalog().then((l) => live && setList(l));
    return () => {
      live = false;
    };
  }, []);
  return list;
}

/** Case- and accent-insensitive match on name, brand or category. */
export function searchCatalog(list: CatalogProduct[], query: string) {
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((p) => {
    const hay = norm(`${p.brand} ${p.name} ${p.category}`);
    return words.every((w) => hay.includes(w));
  });
}

/** Everyone's ratings for a product, as counts. */
export async function ratingSummary(productId: string) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc('product_rating_summary', { p_product: productId });
  if (error || !data?.[0]) return null;
  return data[0] as { loves: number; oks: number; nopes: number; total: number };
}

export type BrandRow = { brand: string; score: number; ratings: number; raters: number; loves: number };

/** Everyone's ratings rolled up by brand, best first. Empty offline or before anyone has rated. */
export async function brandLeaderboard(limit = 20): Promise<BrandRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.rpc('brand_leaderboard', { p_limit: limit });
  if (error || !Array.isArray(data)) return [];
  return data.map((r) => ({ ...r, score: Number(r.score) }));
}
