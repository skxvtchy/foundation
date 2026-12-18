import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ProductThumb } from '../components/ProductThumb';
import { CATEGORY_LABEL, CustomProduct, findProduct, KIT_SECTIONS } from '../data/products';
import { addDays, formatDate, today } from '../dates';
import { expiryInfo, expiryLabel } from '../expiry';
import { colors, radius } from '../theme';
import { JournalEntry, Rating, productUsage } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  customProducts: CustomProduct[];
  opened: Record<string, string>;
  ratings: Record<string, Rating>;
};

const WINDOW_DAYS = 14;
const RATING_BADGE: Record<Rating, string> = { love: '❤️', ok: '👍', nope: '👎' };

/** What's in your routine right now: products logged in the last two weeks, grouped like the kit. */
export function UsingScreen({ entries, customProducts, opened, ratings }: Props) {
  const since = addDays(today(), -(WINDOW_DAYS - 1));
  const usage = productUsage(entries.filter((e) => e.date >= since));
  const items = Object.entries(usage)
    .map(([id, u]) => ({ id, u, p: findProduct(id, customProducts) }))
    .filter((x) => !!x.p)
    .sort((a, b) => b.u.count - a.u.count || b.u.last.localeCompare(a.u.last));

  if (items.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyEmoji}>🧴</Text>
        <Text style={styles.emptyTitle}>Nothing in your routine yet</Text>
        <Text style={styles.emptyText}>
          Log the products you use on a day in Skincare History and they’ll show up here as your current kit.
        </Text>
      </View>
    );
  }

  // Group in the same order as the kit sections (skin prep, base, eyes, ...).
  const order = KIT_SECTIONS.flatMap((s) => s.categories);
  const groups = KIT_SECTIONS.map((s) => ({
    title: s.title,
    items: items
      .filter((x) => s.categories.includes(x.p!.category))
      .sort((a, b) => order.indexOf(a.p!.category) - order.indexOf(b.p!.category)),
  })).filter((g) => g.items.length > 0);
  const daysLogged = new Set(entries.filter((e) => e.date >= since && e.productIds.length).map((e) => e.date)).size;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <View style={styles.summary}>
        <Text style={styles.summaryBig}>{items.length}</Text>
        <Text style={styles.summaryText}>
          product{items.length === 1 ? '' : 's'} in your routine{'\n'}
          <Text style={styles.summaryMuted}>
            logged on {daysLogged} of the last {WINDOW_DAYS} days
          </Text>
        </Text>
      </View>

      {groups.map((g) => (
        <View key={g.title}>
          <Text style={styles.section}>{g.title}</Text>
          {g.items.map(({ id, u, p }) => {
            const exp = opened[id] ? expiryInfo(opened[id], p!.category) : undefined;
            return (
              <View key={id} style={styles.row}>
                <ProductThumb category={p!.category} size={48} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.brand} numberOfLines={1}>
                    {p!.brand} · {CATEGORY_LABEL[p!.category]}
                  </Text>
                  <Text style={styles.name} numberOfLines={2}>
                    {p!.name}
                  </Text>
                  <Text style={styles.meta}>
                    {ratings[id] ? `${RATING_BADGE[ratings[id]]}  ` : ''}
                    Used {u.count}× · last {u.last === today() ? 'today' : formatDate(u.last)}
                  </Text>
                </View>
                {exp && exp.status !== 'fresh' && (
                  <View style={[styles.badge, exp.status === 'expired' ? styles.badgeBad : styles.badgeSoon]}>
                    <Text style={[styles.badgeText, { color: exp.status === 'expired' ? colors.bad : '#B4572A' }]}>
                      {expiryLabel(exp)}
                    </Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingTop: 4, paddingBottom: 40 },
  summary: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.ink, borderRadius: radius + 4,
    padding: 16,
  },
  summaryBig: { color: '#fff', fontSize: 36, fontWeight: '900' },
  summaryText: { color: '#fff', fontSize: 16, fontWeight: '700', lineHeight: 21 },
  summaryMuted: { color: 'rgba(255,255,255,0.65)', fontSize: 13, fontWeight: '600' },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 22, marginBottom: 10 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius,
    padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.line,
  },
  brand: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  name: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: 1 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 3 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, maxWidth: 90 },
  badgeBad: { backgroundColor: colors.badSoft },
  badgeSoon: { backgroundColor: colors.peach },
  badgeText: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyEmoji: { fontSize: 44 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: 10, textAlign: 'center' },
  emptyText: { color: colors.muted, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 6 },
});
