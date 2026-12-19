import { useEffect, useRef, useState } from 'react';
import { useApp } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { chunks, fetchAll } from '../paging';
import { Rating, toStars } from '../useAppData';

type Row = { product_id: string; rating: string; stars?: number | null; note?: string | null; position: number | null };

/** The old love / ok / nope column, still filled for older app versions. */
const legacy = (stars: Rating) => (stars >= 4 ? 'love' : stars === 3 ? 'ok' : 'nope');
/** Until the server has the stars and note columns (migration 20261240000000_star_ratings.sql). */
const missingColumns = (message: string) => /stars|note|column/i.test(message);

/**
 * Keeps your ratings and ranking saved to your account (product_ratings), so they survive a new phone
 * and count towards each product's community rating. On sign-in, an empty phone takes the saved
 * ranking; otherwise the phone's ranking is saved. After that, every change is saved a moment later.
 */
export function RatingSync() {
  const { loaded, ratings, notes, ranking, rateProduct, setRanking } = useApp();
  const { session } = useAuth();
  const userId = session?.user.id;
  const [pulledFor, setPulledFor] = useState<string | null>(null);
  const saved = useRef<Set<string>>(new Set());

  // First, per account: bring the saved ranking down to an empty phone.
  useEffect(() => {
    if (!isSupabaseConfigured || !loaded || !userId || pulledFor === userId) return;
    let live = true;
    // Every rating, in pages (one request stops at the server's row cap).
    const pull = (columns: string) =>
      fetchAll<Row>((from, to) => supabase.from('product_ratings').select(columns).order('product_id').range(from, to).returns<Row[]>());
    pull('product_id,rating,stars,note,position')
      .catch(() => pull('product_id,rating,position'))
      .then((rows) => {
      if (!live) return;
      saved.current = new Set(rows.map((r) => r.product_id));
      if (Object.keys(ratings).length === 0 && rows.length > 0) {
        for (const r of rows) {
          const stars = toStars(r.stars ?? r.rating);
          if (stars) rateProduct(r.product_id, stars, r.note ?? undefined);
        }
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
      const rows = Object.entries(ratings).map(([product_id, stars]) => {
        const i = ranking.indexOf(product_id);
        return {
          user_id: userId, product_id, rating: legacy(stars), stars, note: notes[product_id] ?? null,
          position: i === -1 ? null : i, updated_at: new Date().toISOString(),
        };
      });
      if (rows.length) {
        let { error } = await supabase.from('product_ratings').upsert(rows);
        // Server not updated yet: save without stars and notes rather than not at all.
        if (error && missingColumns(error.message)) {
          ({ error } = await supabase.from('product_ratings').upsert(rows.map(({ stars: _s, note: _n, ...r }) => r)));
        }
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
  }, [ratings, notes, ranking, userId, pulledFor]);

  return null;
}
