import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { LeaderRow, productLeaderboard } from '../catalog';
import { CATEGORY_LABEL, Category } from '../data/products';
import { today } from '../dates';
import { useShelf } from '../shelf';
import { createStyles } from '../theme';
import { productUsage } from '../useAppData';
import { AddButton, GridBadge, ProductGrid } from './ProductGrid';
import { Stars } from './Stars';

export type TopKind = 'skincare' | 'makeup';
export const TOP_TITLE: Record<TopKind, string> = { skincare: 'Top skincare', makeup: 'Top makeup' };

/** Real rankings only: what people use and how they rate it. Empty until anyone has. */
export async function loadTop(kind: TopKind, limit = 50): Promise<LeaderRow[]> {
  const rows = await productLeaderboard(kind, limit).catch(() => [] as LeaderRow[]);
  // The same product can be in the catalog twice (different codes); keep its best-ranked one.
  const seen = new Set<string>();
  return rows.filter((r) => {
    const name = `${r.brand}|${r.name}`.toLowerCase().replace(/[^a-z0-9|]+/g, '').slice(0, 40);
    const keys = [name, r.imageUrl].filter(Boolean) as string[];
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  });
}

/**
 * Whether you already have a product (using it now, logged it, rated it or put it on Yours),
 * and a Shop-style "add to what I'm using".
 */
export function useOwned() {
  const app = useApp();
  const { place } = useShelf();
  const usage = productUsage(app.entries);
  const owned = (id: string) =>
    place[id] !== 'removed' && (!!app.opened[id] || !!usage[id] || !!app.ratings[id] || !!place[id]);
  const add = (p: LeaderRow) => {
    app.saveCustomProduct({ id: p.id, name: p.name, brand: p.brand, category: p.category as Category, imageUrl: p.imageUrl });
    app.setOpened(p.id, today());
  };
  return { owned, add };
}

/** A ranked grid, like the Shop: #rank, stars, and a + on the ones you don't have yet. */
export function TopGrid({ list }: { list: LeaderRow[] }) {
  const styles = useStyles();
  const { owned, add } = useOwned();
  return (
    <ProductGrid
      onPress={(id) => router.push({ pathname: '/product/[id]', params: { id } })}
      items={list.map((p, i) => {
        const category = p.category as Category;
        return {
          id: p.id,
          name: p.name,
          category,
          image: p.imageUrl,
          meta: p.users ? `${p.brand || CATEGORY_LABEL[category]} · ${p.users} using` : p.brand || CATEGORY_LABEL[category],
          badge: <GridBadge text={`#${i + 1}`} tone={i < 3 ? 'dark' : 'light'} />,
          extra: p.avgStars ? (
            <View style={styles.stars}>
              <Stars value={p.avgStars} size={11} />
            </View>
          ) : undefined,
          accessory: owned(p.id) ? undefined : (
            <AddButton on={false} onPress={() => add(p)} label={`Add ${p.name} to what you’re using`} />
          ),
        };
      })}
    />
  );
}

export function TopEmpty() {
  const styles = useStyles();
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>No rankings yet</Text>
      <Text style={styles.emptyText}>As people use and rate products, the favourites show up here.</Text>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  stars: { marginTop: 5 },
  empty: { alignItems: 'center', gap: 6, paddingHorizontal: 32, paddingVertical: 40 },
  emptyTitle: { fontSize: 18, color: colors.ink },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
}));
