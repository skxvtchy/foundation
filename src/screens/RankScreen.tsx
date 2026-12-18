import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ProductThumb } from '../components/ProductThumb';
import { CATEGORY_LABEL, CustomProduct, findProduct } from '../data/products';
import { colors, radius } from '../theme';
import { JournalEntry, Rating, productUsage } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  opened: Record<string, string>;
  customProducts: CustomProduct[];
  ranking: string[];
  onRank: (ids: string[]) => void;
};

const RATING_ORDER: Record<Rating, number> = { love: 0, ok: 1, nope: 2 };
const MEDALS = ['🥇', '🥈', '🥉'];
const RATING_BADGE: Record<Rating, string> = { love: '❤️', ok: '👍', nope: '👎' };

/** Your tried products in your own order: move them up and down to rank them. */
export function RankScreen({ entries, ratings, opened, customProducts, ranking, onRank }: Props) {
  const usage = productUsage(entries);
  const tried = new Set([...Object.keys(usage), ...Object.keys(ratings), ...Object.keys(opened)]);
  // Keep your saved order; anything new goes after it, loved and most-used first.
  const unranked = [...tried]
    .filter((id) => !ranking.includes(id))
    .sort(
      (a, b) =>
        (RATING_ORDER[ratings[a]] ?? 1.5) - (RATING_ORDER[ratings[b]] ?? 1.5) ||
        (usage[b]?.count ?? 0) - (usage[a]?.count ?? 0),
    );
  const order = [...ranking.filter((id) => tried.has(id)), ...unranked]
    .map((id) => ({ id, p: findProduct(id, customProducts) }))
    .filter((x) => !!x.p);

  const move = (i: number, by: number) => {
    const ids = order.map((x) => x.id);
    const j = i + by;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    onRank(ids);
  };

  if (order.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyEmoji}>🏆</Text>
        <Text style={styles.emptyTitle}>Rank your products</Text>
        <Text style={styles.emptyText}>
          Log products in your Skincare History or rate them under Tried, then put them in order here, best first.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <Text style={styles.hint}>Your favourites, best first. Use the arrows to move a product.</Text>
      {order.map(({ id, p }, i) => (
        <View key={id} style={[styles.row, i < 3 && styles.podium]}>
          <Text style={[styles.rank, i < 3 && styles.rankTop]}>{i < 3 ? MEDALS[i] : i + 1}</Text>
          <ProductThumb category={p!.category} size={46} />
          <View style={{ flex: 1 }}>
            <Text style={styles.brand} numberOfLines={1}>
              {p!.brand} · {CATEGORY_LABEL[p!.category]}
            </Text>
            <Text style={styles.name} numberOfLines={2}>
              {p!.name}
            </Text>
            <Text style={styles.meta}>
              {ratings[id] ? `${RATING_BADGE[ratings[id]]}  ` : ''}
              {usage[id] ? `Used ${usage[id].count}×` : ''}
            </Text>
          </View>
          <View style={styles.arrows}>
            <Arrow up disabled={i === 0} onPress={() => move(i, -1)} />
            <Arrow disabled={i === order.length - 1} onPress={() => move(i, 1)} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function Arrow({ up, disabled, onPress }: { up?: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      style={({ pressed }) => [styles.arrow, disabled && { opacity: 0.25 }, pressed && { backgroundColor: colors.roseSoft }]}
      accessibilityRole="button"
      accessibilityLabel={up ? 'Move up' : 'Move down'}
    >
      <SymbolView
        name={up ? 'chevron.up' : 'chevron.down'}
        size={14}
        weight="bold"
        tintColor={colors.ink}
        fallback={<Text style={{ fontWeight: '800' }}>{up ? '↑' : '↓'}</Text>}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingTop: 4, paddingBottom: 40 },
  hint: { color: colors.muted, fontSize: 13, marginBottom: 12 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius,
    padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.line,
  },
  podium: { borderColor: colors.roseSoft, borderWidth: 2 },
  rank: { width: 28, textAlign: 'center', fontSize: 17, fontWeight: '800', color: colors.muted },
  rankTop: { fontSize: 24 },
  brand: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  name: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: 1 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 3 },
  arrows: { gap: 4 },
  arrow: { width: 32, height: 28, borderRadius: 8, backgroundColor: '#F3EDEF', alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyEmoji: { fontSize: 44 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: 10 },
  emptyText: { color: colors.muted, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 6 },
});
