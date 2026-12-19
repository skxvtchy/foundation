import { useEffect, useRef, useState } from 'react';
import { useApp } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { chunks, fetchAll } from '../paging';
import { Rating } from '../useAppData';

type Row = { product_id: string; rating: Rating; position: number | null };

/**
 * Keeps your ratings and ranking saved to your account (product_ratings), so they survive a new phone
 * and count towards each product's community rating. On sign-in, an empty phone takes the saved
 * ranking; otherwise the phone's ranking is saved. After that, every change is saved a moment later.
 */
export function RatingSync() {
  const { loaded, ratings, ranking, rateProduct, setRanking } = useApp();
  const { session } = useAuth();
  const userId = session?.user.id;
  const [pulledFor, setPulledFor] = useState<string | null>(null);
  const saved = useRef<Set<string>>(new Set());

  // First, per account: bring the saved ranking down to an empty phone.
  useEffect(() => {
    if (!isSupabaseConfigured || !loaded || !userId || pulledFor === userId) return;
    let live = true;
    // Every rating, in pages (one request stops at the server's row cap).
    fetchAll<Row>((from, to) =>
      supabase.from('product_ratings').select('product_id,rating,position').order('product_id').range(from, to).returns<Row[]>(),
    ).then((rows) => {
      if (!live) return;
      saved.current = new Set(rows.map((r) => r.product_id));
      if (Object.keys(ratings).length === 0 && rows.length > 0) {
        for (const r of rows) rateProduct(r.product_id, r.rating);
        setRanking(
          [...rows].sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9)).map((r) => r.product_id),
        );
      }
      setPulledFor(userId);
    }, () => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per account, after the phone's data loads
  }, [loaded, userId, pulledFor]);

  // Then save every change, a moment after it happens.
  useEffect(() => {
    if (!isSupabaseConfigured || !userId || pulledFor !== userId) return;
    const t = setTimeout(async () => {
      const rows = Object.entries(ratings).map(([product_id, rating]) => {
        const i = ranking.indexOf(product_id);
        return { user_id: userId, product_id, rating, position: i === -1 ? null : i, updated_at: new Date().toISOString() };
      });
      if (rows.length) {
        const { error } = await supabase.from('product_ratings').upsert(rows);
        if (error) return console.warn('[RatingSync]', error.message);
      }
      const removed = [...saved.current].filter((id) => !ratings[id]);
      // In chunks, so a long list of ids doesn't overflow the request URL.
      for (const ids of chunks(removed)) {
        const { error } = await supabase.from('product_ratings').delete().in('product_id', ids);
        if (error) return console.warn('[RatingSync]', error.message);
      }
      saved.current = new Set(Object.keys(ratings));
    }, 1500);
    return () => clearTimeout(t);
  }, [ratings, ranking, userId, pulledFor]);

  return null;
}
