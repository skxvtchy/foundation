import { Category, CustomProduct, findProduct } from './data/products';
import type { JournalEntry } from './useAppData';

/** Skincare product kinds; anything else is makeup. */
/** Body & hair ('other') goes with skincare, so a shampoo never makes a day count as makeup. */
export const SKINCARE: Category[] = ['cleanser', 'moisturizer', 'sunscreen', 'primer', 'other'];

export type EntryKind = 'skincare' | 'makeup';

/** A day counts as makeup when it's a try-on look or used any makeup product; everything else is skincare. */
export function kindOf(e: Pick<JournalEntry, 'lookId' | 'productIds'>, custom: CustomProduct[]): EntryKind {
  const makeup =
    !!e.lookId ||
    e.productIds.some((id) => {
      const p = findProduct(id, custom);
      return !!p && !SKINCARE.includes(p.category);
    });
  return makeup ? 'makeup' : 'skincare';
}

/**
 * One skincare and one makeup log a day: folds `incoming` into the day's existing entry of the
 * same kind. The newer photo, note, scan, look and rating win; products are combined.
 */
export function mergeEntries(existing: JournalEntry, incoming: JournalEntry): JournalEntry {
  return {
    ...existing,
    ...incoming,
    id: existing.id,
    photoUri: incoming.photoUri ?? existing.photoUri,
    note: incoming.note?.trim() ? incoming.note : existing.note,
    productIds: [...new Set([...existing.productIds, ...incoming.productIds])],
    scan: incoming.scan ?? existing.scan,
    lookId: incoming.lookId ?? existing.lookId,
    rating: incoming.rating ?? existing.rating,
  };
}

/** The day's entry of the same kind (skincare or makeup) that this one must merge into, if any. */
export function twinOf(entry: JournalEntry, entries: JournalEntry[], custom: CustomProduct[]): JournalEntry | undefined {
  const kind = kindOf(entry, custom);
  return entries.find(
    (e) =>
      e.id !== entry.id &&
      e.date === entry.date &&
      kindOf(e, custom) === kind,
  );
}
