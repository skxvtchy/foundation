import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { BrandRow, brandLeaderboard } from '../catalog';
import { GridBadge, GridSection, ProductGrid, RateStar } from '../components/ProductGrid';
import { Member } from '../data/leaderboard';
import { CATEGORY_LABEL, CustomProduct, findProduct } from '../data/products';
import { bucketOf, ranked, scores } from '../ranking';
import { createStyles, useTheme } from '../theme';
import { JournalEntry, Rating, productUsage } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  opened: Record<string, string>;
  customProducts: CustomProduct[];
  ranking: string[];
  /** Opens the rating sheet for a product. */
  onRate: (id: string) => void;
  /** Your row on the leaderboard (kept for callers; the grid view doesn't show it). */
  me?: Member;
};

/** Beli-style ranking as a grid: every rated product with its place and score out of 10, then ones to rate. */
export function RankScreen({ entries, ratings, opened, customProducts, ranking, onRate }: Props) {
  const styles = useStyles();
  const [tab, setTab] = useState<'yours' | 'brands'>('brands');
  const usage = productUsage(entries);
  const score = scores(ranking, ratings);
  const list = ranked(ranking, ratings)
    .map((id) => ({ id, p: findProduct(id, customProducts) }))
    .filter((x) => !!x.p);
  // Logged, opened or added by you, but not rated yet.
  const unrated = [...new Set([...Object.keys(usage), ...Object.keys(opened), ...customProducts.map((c) => c.id)])]
    .filter((id) => !ratings[id])
    .map((id) => ({ id, p: findProduct(id, customProducts) }))
    .filter((x) => !!x.p);

  return (
    <ScrollView contentContainerStyle={styles.body}>
      {/* Your own ranking, or everyone's ratings rolled up by brand */}
      <View style={styles.seg}>
        {(['brands', 'yours'] as const).map((k) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[styles.segBtn, tab === k && styles.segOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
            <Text style={[styles.segText, tab === k && styles.segTextOn]}>{k === 'yours' ? 'Your ranking' : 'Top brands'}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'brands' ? (
        <Brands />
      ) : (
      <>
      {list.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Rate your first product</Text>
          <Text style={styles.emptyText}>Say if you liked it, then compare it with others. Each product gets a score out of 10.</Text>
        </View>
      ) : (
        <>
          <GridSection title="Your ranking" right={`${list.length} rated`} />
          <ProductGrid
            onPress={onRate}
            items={list.map(({ id, p }, i) => {
              const b = bucketOf(ratings[id]);
              return {
                id,
                name: p!.name,
                category: p!.category,
                meta: `${p!.brand || CATEGORY_LABEL[p!.category]}${usage[id] ? ` · used ${usage[id].count}×` : ''}`,
                badge: <GridBadge text={`#${i + 1}`} tone={i < 3 ? 'dark' : 'light'} />,
                rating: (
                  <View style={[styles.score, { borderColor: b.color }]}>
                    <Text style={[styles.scoreText, { color: b.color }]}>{score[id].toFixed(1)}</Text>
                  </View>
                ),
              };
            })}
          />
        </>
      )}

      {unrated.length > 0 && (
        <>
          <GridSection title="Waiting for a rating" right={String(unrated.length)} />
          <ProductGrid
            onPress={onRate}
            items={unrated.map(({ id, p }) => ({
              id,
              name: p!.name,
              category: p!.category,
              meta: p!.brand || CATEGORY_LABEL[p!.category],
              accessory: (
                <RateStar onPress={() => onRate(id)} label={`Rate ${p!.name}`} />
              ),
            }))}
          />
        </>
      )}
      </>
      )}
    </ScrollView>
  );
}

/** The public leaderboard: brands by everyone's ratings, out of 10. */
function Brands() {
  const { colors } = useTheme();
  const styles = useStyles();
  const [rows, setRows] = useState<BrandRow[] | null>(null);
  useEffect(() => {
    let live = true;
    brandLeaderboard(30).then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, []);
  if (!rows) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.rose} />;
  if (rows.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No brand rankings yet</Text>
        <Text style={styles.emptyText}>As people rate products, the best-loved brands show up here.</Text>
      </View>
    );
  }
  return (
    <>
      <GridSection title="Top brands" right="Everyone’s ratings" />
      {rows.map((r, i) => (
        <View key={r.brand} style={styles.brandRow}>
          <Text style={[styles.brandRank, i < 3 && { color: colors.rose }]}>{i + 1}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandName} numberOfLines={1}>{r.brand}</Text>
            <Text style={styles.brandMeta}>{r.ratings} rating{r.ratings === 1 ? '' : 's'} · {r.loves} loved</Text>
          </View>
          <View style={[styles.score, { borderColor: bucketOf(r.score >= 7 ? 'love' : r.score >= 4 ? 'ok' : 'nope').color }]}>
            <Text style={[styles.scoreText, { color: bucketOf(r.score >= 7 ? 'love' : r.score >= 4 ? 'ok' : 'nope').color }]}>{r.score.toFixed(1)}</Text>
          </View>
        </View>
      ))}
    </>
  );
}

const useStyles = createStyles((colors) => ({
  body: { paddingBottom: 120 },
  score: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  scoreText: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  rate: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 6 },
  seg: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 999, padding: 3, marginHorizontal: 20, marginTop: 14 },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segOn: { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  segText: { fontSize: 14, color: colors.muted },
  segTextOn: { color: colors.ink, fontWeight: '500' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  brandRank: { width: 24, fontSize: 17, color: colors.muted, fontVariant: ['tabular-nums'] },
  brandName: { fontSize: 16, color: colors.ink },
  brandMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  empty: { alignItems: 'center', gap: 6, paddingHorizontal: 32, paddingVertical: 40 },
  emptyTitle: { fontSize: 18, color: colors.ink },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
}));
