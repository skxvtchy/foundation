import AsyncStorage from '@react-native-async-storage/async-storage';
import { CustomProduct } from './data/products';
import { GlamItem } from './glamHistory';
import { supabase } from './lib/supabase';
import { fetchAll } from './paging';
import { localPhotoUri, photoName, removePhotos, uploadPhoto } from './photoBackup';
import { JournalEntry, SyncPatch } from './useAppData';

/**
 * The logic behind AppDataSync: turns the phone's data into server rows and back, merges what the
 * server has into the phone, and saves the phone's changes.
 *
 * Each account keeps a "snapshot" on the phone of what the server held after the last successful sync.
 * Comparing the phone and the server against it tells an edit from a delete, and which side made it:
 *  - a row the phone has but the snapshot doesn't is new here, so it's uploaded;
 *  - a row in the snapshot the phone no longer has was deleted here, so it's deleted on the server;
 *  - a row in the snapshot the server no longer has was deleted on another phone, so it goes here too.
 * Because the snapshot is only moved forward after the server accepts a change, anything done offline
 * is simply sent the next time a sync gets through: that comparison is the queue.
 */

// Server rows, exactly as selected (no user_id / updated_at), so a phone row and a server row compare equal.
type EntryRow = {
  id: string;
  date: string;
  note: string;
  product_ids: string[];
  look_id: string | null;
  rating: number | null;
  photo: string | null;
  scan: Record<string, string>;
};
type OpenedRow = { product_id: string; opened_on: string };
type CustomRow = { id: string; name: string; brand: string; category: string; image_url: string | null; link: string | null };
type GlamRow = { id: string; look_id: string; look_name: string; kind: 'look' | 'steps'; photos: string[]; created_at: string };

type Rows = {
  journal_entries: Record<string, EntryRow>;
  opened_products: Record<string, OpenedRow>;
  user_products: Record<string, CustomRow>;
  glam_history: Record<string, GlamRow>;
};
type TableName = keyof Rows;
type AnyRow = Rows[TableName][string];

const TABLES: Record<TableName, { key: string; columns: string }> = {
  journal_entries: { key: 'id', columns: 'id,date,note,product_ids,look_id,rating,photo,scan' },
  opened_products: { key: 'product_id', columns: 'product_id,opened_on' },
  user_products: { key: 'id', columns: 'id,name,brand,category,image_url,link' },
  glam_history: { key: 'id', columns: 'id,look_id,look_name,kind,photos,created_at' },
};
const NAMES = Object.keys(TABLES) as TableName[];

/** What the phone holds, as AppDataSync passes it in. */
export type LocalData = {
  entries: JournalEntry[];
  opened: Record<string, string>;
  customProducts: CustomProduct[];
  glam: GlamItem[];
};

type Snapshot = { rows: Record<TableName, Record<string, string>>; photos: string[] };

// --- Converting -------------------------------------------------------------------------------------

/** JSON with sorted keys, so the same row always gives the same string. */
function canon(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canon(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

function entryRow(e: JournalEntry): EntryRow {
  const scan: Record<string, string> = {};
  for (const [angle, uri] of Object.entries(e.scan ?? {})) if (uri) scan[angle] = photoName(uri);
  return {
    id: e.id,
    date: e.date,
    note: e.note ?? '',
    product_ids: e.productIds ?? [],
    look_id: e.lookId ?? null,
    rating: e.rating ?? null,
    photo: e.photoUri ? photoName(e.photoUri) : null,
    scan,
  };
}

function entryFromRow(r: EntryRow): JournalEntry {
  const scan: JournalEntry['scan'] = {};
  for (const [angle, name] of Object.entries(r.scan ?? {})) scan[angle as keyof typeof scan] = localPhotoUri(name);
  return {
    id: r.id,
    date: r.date,
    note: r.note,
    productIds: r.product_ids,
    ...(r.look_id != null && { lookId: r.look_id }),
    ...(r.rating != null && { rating: r.rating }),
    ...(r.photo && { photoUri: localPhotoUri(r.photo) }),
    ...(Object.keys(scan).length > 0 && { scan }),
  };
}

function glamRow(g: GlamItem): GlamRow {
  return {
    id: g.id,
    look_id: g.lookId,
    look_name: g.lookName,
    kind: g.kind,
    photos: g.photos.map(photoName),
    created_at: new Date(g.createdAt).toISOString(),
  };
}

function glamFromRow(r: GlamRow): GlamItem {
  return { id: r.id, lookId: r.look_id, lookName: r.look_name, kind: r.kind, photos: r.photos.map(localPhotoUri), createdAt: r.created_at };
}

/** The server returns timestamps as `…+00:00`; the phone writes `…Z`. Make them match. */
function normalize(table: TableName, r: AnyRow): AnyRow {
  if (table === 'glam_history') return { ...(r as GlamRow), created_at: new Date((r as GlamRow).created_at).toISOString() };
  if (table === 'journal_entries') return { ...(r as EntryRow), scan: (r as EntryRow).scan ?? {} };
  return r;
}

function toRows(local: LocalData): Rows {
  return {
    journal_entries: Object.fromEntries(local.entries.map((e) => [e.id, entryRow(e)])),
    opened_products: Object.fromEntries(Object.entries(local.opened).map(([product_id, opened_on]) => [product_id, { product_id, opened_on }])),
    user_products: Object.fromEntries(
      local.customProducts.map((p) => [
        p.id,
        { id: p.id, name: p.name, brand: p.brand ?? '', category: p.category, image_url: p.imageUrl ?? null, link: p.link ?? null },
      ]),
    ),
    glam_history: Object.fromEntries(local.glam.map((g) => [g.id, glamRow(g)])),
  };
}

function photosOf(table: TableName, r: AnyRow): string[] {
  if (table === 'journal_entries') {
    const e = r as EntryRow;
    return [...(e.photo ? [e.photo] : []), ...Object.values(e.scan ?? {})];
  }
  if (table === 'glam_history') return (r as GlamRow).photos;
  return [];
}

/** Photo name → the phone's file, for uploading. */
function localUris(local: LocalData): Map<string, string> {
  const uris = new Map<string, string>();
  const add = (uri?: string) => uri && uris.set(photoName(uri), uri);
  for (const e of local.entries) {
    add(e.photoUri);
    Object.values(e.scan ?? {}).forEach(add);
  }
  for (const g of local.glam) g.photos.forEach(add);
  return uris;
}

// --- Snapshot ---------------------------------------------------------------------------------------

const snapshotKey = (userId: string) => `baddies.sync.v1.${userId}`;

async function loadSnapshot(userId: string): Promise<Snapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(snapshotKey(userId));
    if (!raw) return null;
    const snap = JSON.parse(raw) as Snapshot;
    // Saved before the table was renamed: keep what was synced, or deleted products would come back.
    const { custom_products: old, ...rows } = snap.rows as Snapshot['rows'] & { custom_products?: Record<string, string> };
    return old ? { ...snap, rows: { ...rows, user_products: rows.user_products ?? old } } : snap;
  } catch {
    return null;
  }
}

function saveSnapshot(userId: string, s: Snapshot) {
  return AsyncStorage.setItem(snapshotKey(userId), JSON.stringify(s));
}

// --- Pull -------------------------------------------------------------------------------------------

export type PullResult = {
  patch: SyncPatch;
  glam: { put: GlamItem[]; del: string[] };
  /** Every photo the server's rows point at, to download if this phone lacks it. */
  photos: string[];
};

/** Reads everything the server has for this account and works out what the phone should take from it. */
export async function pull(userId: string, local: LocalData): Promise<PullResult> {
  const results = await Promise.all(
    NAMES.map(async (t) => {
      // Every row, in pages: one request stops at the server's row cap, and a missing row here would
      // look like a deletion to the merge below.
      const rows = await fetchAll<AnyRow>((from, to) =>
        supabase.from(t).select(TABLES[t].columns).order(TABLES[t].key).range(from, to).returns<AnyRow[]>(),
      ).catch((e: Error) => {
        throw new Error(`${t}: ${e.message}`);
      });
      const key = TABLES[t].key as keyof AnyRow;
      return [t, Object.fromEntries(rows.map((r) => [String(r[key]), normalize(t, r)]))] as const;
    }),
  );
  const server = Object.fromEntries(results) as Rows;
  const mine = toRows(local);
  const base = await loadSnapshot(userId);

  const take = {} as Record<TableName, { put: AnyRow[]; del: string[] }>;
  for (const t of NAMES) take[t] = merge<AnyRow>(mine[t], server[t], base?.rows[t]);

  const photos = NAMES.flatMap((t) => Object.values(server[t]).flatMap((r) => photosOf(t, r)));
  // From now on, compare against what the server holds. The phone's own pending changes are
  // whatever still differs from it, and the next push sends them.
  await saveSnapshot(userId, {
    rows: Object.fromEntries(
      NAMES.map((t) => [t, Object.fromEntries(Object.entries(server[t]).map(([id, r]) => [id, canon(r)]))]),
    ) as Snapshot['rows'],
    photos: [...new Set([...(base?.photos ?? []), ...photos])],
  });

  return {
    patch: {
      entries: { put: (take.journal_entries.put as EntryRow[]).map(entryFromRow), del: take.journal_entries.del },
      opened: {
        put: Object.fromEntries((take.opened_products.put as OpenedRow[]).map((r) => [r.product_id, r.opened_on])),
        del: take.opened_products.del,
      },
      customProducts: {
        put: (take.user_products.put as CustomRow[]).map(({ image_url, link, ...r }) => ({
          ...r,
          category: r.category as CustomProduct['category'],
          imageUrl: image_url ?? undefined,
          link: link ?? undefined,
        })),
        del: take.user_products.del,
      },
    },
    glam: { put: (take.glam_history.put as GlamRow[]).map(glamFromRow), del: take.glam_history.del },
    photos,
  };
}

/**
 * Three-way merge of one table. Returns the server rows the phone should take, and the ids the phone
 * should drop. Without a snapshot (the first sync of this account on this phone) nothing is dropped:
 * the phone keeps its own rows and adds the server's.
 */
function merge<R>(mine: Record<string, R>, server: Record<string, R>, base?: Record<string, string>) {
  const put: R[] = [];
  const del: string[] = [];
  for (const id of new Set([...Object.keys(mine), ...Object.keys(server)])) {
    const m = mine[id] !== undefined ? canon(mine[id]) : undefined;
    const s = server[id] !== undefined ? canon(server[id]) : undefined;
    const b = base?.[id];
    if (s !== undefined && m === undefined) {
      // On the server only: new from another phone, unless this phone deleted it (then push deletes it).
      if (b === undefined) put.push(server[id]);
    } else if (s === undefined && m !== undefined) {
      // On the phone only: deleted on another phone if it was synced and not edited here since.
      if (b !== undefined && m === b) del.push(id);
    } else if (s !== undefined && m !== undefined && s !== m) {
      // Both, different: take the server's when only the server changed it; otherwise the phone wins.
      if (b !== undefined && m === b) put.push(server[id]);
    }
  }
  return { put, del };
}

// --- Push -------------------------------------------------------------------------------------------

const CHUNK = 200;

/** Sends everything that differs from the snapshot: photos first, then rows, then deletes. Throws to retry. */
export async function push(userId: string, local: LocalData) {
  const snap = (await loadSnapshot(userId)) ?? { rows: {} as Snapshot['rows'], photos: [] };
  for (const t of NAMES) snap.rows[t] ??= {};
  const mine = toRows(local);
  const uploaded = new Set(snap.photos);
  const uris = localUris(local);
  const now = new Date().toISOString();

  for (const t of NAMES) {
    const changed = Object.entries(mine[t]).filter(([id, r]) => snap.rows[t][id] !== canon(r));
    // Photos before the rows that point at them, so a restored row never lacks its photo.
    for (const name of new Set(changed.flatMap(([, r]) => photosOf(t, r)))) {
      if (uploaded.has(name)) continue;
      const uri = uris.get(name);
      if (uri && (await uploadPhoto(userId, uri))) {
        uploaded.add(name);
        snap.photos = [...uploaded];
        await saveSnapshot(userId, snap);
      }
    }
    for (let i = 0; i < changed.length; i += CHUNK) {
      const part = changed.slice(i, i + CHUNK);
      const { error } = await supabase.from(t).upsert(part.map(([, r]) => ({ ...r, user_id: userId, updated_at: now })));
      if (error) throw new Error(`${t}: ${error.message}`);
      for (const [id, r] of part) snap.rows[t][id] = canon(r);
      await saveSnapshot(userId, snap);
    }

    const removed = Object.keys(snap.rows[t]).filter((id) => !(id in mine[t]));
    for (let i = 0; i < removed.length; i += CHUNK) {
      const part = removed.slice(i, i + CHUNK);
      const { error } = await supabase.from(t).delete().eq('user_id', userId).in(TABLES[t].key, part);
      if (error) throw new Error(`${t}: ${error.message}`);
      for (const id of part) delete snap.rows[t][id];
      await saveSnapshot(userId, snap);
    }
  }

  // Finally, photos no row points at any more (a deleted entry, a replaced photo).
  const used = new Set(NAMES.flatMap((t) => Object.values(mine[t]).flatMap((r) => photosOf(t, r))));
  const unused = [...uploaded].filter((n) => !used.has(n));
  if (unused.length) {
    await removePhotos(userId, unused);
    snap.photos = [...uploaded].filter((n) => used.has(n));
    await saveSnapshot(userId, snap);
  }
}

// --- Retrying ---------------------------------------------------------------------------------------

/**
 * Runs a task one at a time. A kick while it runs runs it once more afterwards; a failure tries again
 * after 5 s, 10 s, 20 s … up to 5 minutes (and on the next kick, e.g. the app coming back to the front).
 */
export function createRunner(task: () => Promise<void>, label: string) {
  let running = false;
  let again = false;
  let stopped = false;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const kick = async (): Promise<void> => {
    if (stopped) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    clearTimeout(timer);
    try {
      await task();
      failures = 0;
    } catch (e) {
      failures++;
      console.warn(`[AppDataSync] ${label}:`, e instanceof Error ? e.message : e);
      if (!stopped) timer = setTimeout(kick, Math.min(5000 * 2 ** (failures - 1), 300_000));
    } finally {
      running = false;
      if (again && !stopped) {
        again = false;
        void kick();
      }
    }
  };

  return {
    kick,
    stop: () => {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
