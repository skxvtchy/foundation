import { Rating } from './useAppData';

/**
 * Beli-style ratings: you say whether you liked a product, then compare it with others in the same
 * group to place it. Its score out of 10 comes from where it lands inside its group's range.
 */
export const BUCKETS: { value: Rating; label: string; color: string; soft: string; range: [number, number] }[] = [
  { value: 'love', label: 'I liked it', color: '#2E9E6A', soft: '#E3F5EC', range: [6.8, 10] },
  { value: 'ok', label: 'It was fine', color: '#D59A1C', soft: '#FFF3D6', range: [3.4, 6.7] },
  { value: 'nope', label: 'I didn’t like it', color: '#C8414B', soft: '#FBE5E7', range: [0, 3.3] },
];

export const bucketOf = (r: Rating) => BUCKETS.find((b) => b.value === r)!;

/** Rated product ids per group, best first: your saved order, then anything rated but not yet placed. */
export function groups(ranking: string[], ratings: Record<string, Rating>): Record<Rating, string[]> {
  const out: Record<Rating, string[]> = { love: [], ok: [], nope: [] };
  for (const id of ranking) if (ratings[id] && !out[ratings[id]].includes(id)) out[ratings[id]].push(id);
  for (const [id, r] of Object.entries(ratings)) if (!out[r].includes(id)) out[r].push(id);
  return out;
}

/** Every rated product's score out of 10, one decimal. */
export function scores(ranking: string[], ratings: Record<string, Rating>): Record<string, number> {
  const g = groups(ranking, ratings);
  const out: Record<string, number> = {};
  for (const b of BUCKETS) {
    const ids = g[b.value];
    const [lo, hi] = b.range;
    ids.forEach((id, i) => {
      const s = ids.length === 1 ? hi : hi - ((hi - lo) * i) / (ids.length - 1);
      out[id] = Math.round(s * 10) / 10;
    });
  }
  return out;
}

/** All rated products in one list, best first. */
export function ranked(ranking: string[], ratings: Record<string, Rating>): string[] {
  const g = groups(ranking, ratings);
  return [...g.love, ...g.ok, ...g.nope];
}

/** The new overall order after putting `id` at `index` within its group. */
export function place(
  ranking: string[],
  ratings: Record<string, Rating>,
  id: string,
  bucket: Rating,
  index: number,
): string[] {
  const rest = { ...ratings };
  delete rest[id];
  const g = groups(ranking.filter((x) => x !== id), rest);
  g[bucket].splice(Math.max(0, Math.min(index, g[bucket].length)), 0, id);
  return [...g.love, ...g.ok, ...g.nope];
}
