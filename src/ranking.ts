import { Rating } from './useAppData';

/** Shown under a star count. */
export const STAR_WORDS = ['Didn’t like it', 'Not great', 'It’s okay', 'Really liked it', 'Love it'];

/** All rated products, best first: more stars first, then your saved order (most recently rated first). */
export function ranked(ranking: string[], ratings: Record<string, Rating>): string[] {
  const pos = (id: string) => {
    const i = ranking.indexOf(id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return Object.keys(ratings).sort((a, b) => ratings[b] - ratings[a] || pos(a) - pos(b));
}

/** The new order after (re)rating `id`: it goes first among products with the same stars. */
export function place(ranking: string[], ratings: Record<string, Rating>, id: string, stars: Rating): string[] {
  const rest = { ...ratings };
  delete rest[id];
  const order = ranked(ranking.filter((x) => x !== id), rest);
  const at = order.findIndex((x) => rest[x] <= stars);
  order.splice(at === -1 ? order.length : at, 0, id);
  return order;
}
