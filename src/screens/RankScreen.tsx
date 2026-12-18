import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, Leaderboard } from '../components/ProfileCards';
import { ProductThumb } from '../components/ProductThumb';
import { MEMBERS, Member } from '../data/leaderboard';
import { CATEGORY_LABEL, CustomProduct, findProduct } from '../data/products';
import { bucketOf, ranked, scores } from '../ranking';
import { radius, createStyles } from '../theme';
import { JournalEntry, Rating, productUsage } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  opened: Record<string, string>;
  customProducts: CustomProduct[];
  ranking: string[];
  /** Opens the rating sheet for a product. */
  onRate: (id: string) => void;
  /** Your row on the leaderboard. */
  me: Member;
};

/** Beli-style list: every rated product with its score out of 10, then products waiting for a rating. */
export function RankScreen({ entries, ratings, opened, customProducts, ranking, onRate, me }: Props) {
  const styles = useStyles();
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
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      {list.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Rate your first product</Text>
          <Text style={styles.emptyText}>
            Say if you liked it, then compare it with others. Each product gets a score out of 10.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {list.map(({ id, p }, i) => {
            const b = bucketOf(ratings[id]);
            return (
              <Pressable
                key={id}
                onPress={() => onRate(id)}
                style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={`${i + 1}. ${p!.name}, ${score[id].toFixed(1)} out of 10. Tap to re-rate.`}
              >
                <Text style={styles.rank}>{i + 1}</Text>
                <ProductThumb category={p!.category} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{p!.name}</Text>
                  <Text style={styles.brand} numberOfLines={1}>
                    {p!.brand ? `${p!.brand} · ` : ''}{CATEGORY_LABEL[p!.category]}
                    {usage[id] ? ` · used ${usage[id].count}×` : ''}
                  </Text>
                </View>
                <View style={[styles.score, { borderColor: b.color }]}>
                  <Text style={[styles.scoreText, { color: b.color }]}>{score[id].toFixed(1)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      {unrated.length > 0 && (
        <>
          <Text style={styles.section}>Waiting for a rating</Text>
          <View style={styles.list}>
            {unrated.map(({ id, p }, i) => (
              <View key={id} style={[styles.row, i > 0 && styles.rowLine]}>
                <ProductThumb category={p!.category} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{p!.name}</Text>
                  <Text style={styles.brand} numberOfLines={1}>{p!.brand || CATEGORY_LABEL[p!.category]}</Text>
                </View>
                <Pressable onPress={() => onRate(id)} style={styles.rateBtn} accessibilityRole="button" accessibilityLabel={`Rate ${p!.name}`}>
                  <Text style={styles.rateText}>Rate</Text>
                </Pressable>
              </View>
            ))}
          </View>
        </>
      )}

      <View style={{ marginTop: 28, marginHorizontal: -16 }}>
        <Card title="Leaderboard" right="Streaks">
          <Leaderboard members={MEMBERS} me={me} />
        </Card>
      </View>
    </ScrollView>
  );
}

const useStyles = createStyles((colors) => ({
  body: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 48 },
  list: { backgroundColor: colors.card, borderRadius: radius, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  rank: { width: 20, textAlign: 'center', fontSize: 15, fontWeight: '800', color: colors.muted },
  name: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  brand: { color: colors.muted, fontSize: 12, marginTop: 2 },
  score: { width: 46, height: 46, borderRadius: 23, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontSize: 15, fontWeight: '800' },
  section: { fontSize: 17, fontWeight: '800', color: colors.ink, marginTop: 26, marginBottom: 10, paddingHorizontal: 4 },
  rateBtn: { backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 7 },
  rateText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  empty: { backgroundColor: colors.card, borderRadius: radius, padding: 22, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
}));
