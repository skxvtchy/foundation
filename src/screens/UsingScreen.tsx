import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { ScrollView, Text, View } from 'react-native';
import { FadeIn, Pulse } from '../components/Motion';
import { ProductThumb } from '../components/ProductThumb';
import { CATEGORY_LABEL, CustomProduct, findProduct, KIT_SECTIONS } from '../data/products';
import { addDays, formatDate, today } from '../dates';
import { expiryInfo, expiryLabel } from '../expiry';
import { radius, createStyles, Palette, useTheme } from '../theme';
import { JournalEntry, Rating, productUsage } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  customProducts: CustomProduct[];
  opened: Record<string, string>;
  ratings: Record<string, Rating>;
};

const WINDOW_DAYS = 14;
const RATING_BADGE: Record<Rating, SymbolViewProps['name']> = {
  love: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  ok: { ios: 'hand.thumbsup.fill', android: 'thumb_up', web: 'thumb_up' },
  nope: { ios: 'hand.thumbsdown.fill', android: 'thumb_down', web: 'thumb_down' },
};
const ratingTint = (colors: Palette): Record<Rating, string> => ({ love: colors.rose, ok: colors.good, nope: colors.muted });

/** What's in your routine right now: products logged in the last two weeks, grouped like the kit. */
export function UsingScreen({ entries, customProducts, opened, ratings }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const since = addDays(today(), -(WINDOW_DAYS - 1));
  const usage = productUsage(entries.filter((e) => e.date >= since));
  const items = Object.entries(usage)
    .map(([id, u]) => ({ id, u, p: findProduct(id, customProducts) }))
    .filter((x) => !!x.p)
    .sort((a, b) => b.u.count - a.u.count || b.u.last.localeCompare(a.u.last));

  if (items.length === 0) {
    return (
      <FadeIn style={styles.empty}>
        <Pulse style={styles.emptyIcon}>
          <SymbolView name={{ ios: 'drop.fill', android: 'water_drop', web: 'water_drop' }} size={30} tintColor={colors.rose} fallback={null} />
        </Pulse>
        <Text style={styles.emptyTitle}>Nothing in your routine yet</Text>
        <Text style={styles.emptyText}>
          Log the products you use on a day in Skincare History and they’ll show up here as your current kit.
        </Text>
      </FadeIn>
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
  let n = 0;
  const daysLogged = new Set(entries.filter((e) => e.date >= since && e.productIds.length).map((e) => e.date)).size;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <FadeIn style={styles.summary}>
        <Text style={styles.summaryBig}>{items.length}</Text>
        <Text style={styles.summaryText}>
          product{items.length === 1 ? '' : 's'} in your routine{'\n'}
          <Text style={styles.summaryMuted}>
            logged on {daysLogged} of the last {WINDOW_DAYS} days
          </Text>
        </Text>
      </FadeIn>

      {groups.map((g) => (
        <View key={g.title}>
          <Text style={styles.section}>{g.title}</Text>
          {g.items.map(({ id, u, p }) => {
            const exp = opened[id] ? expiryInfo(opened[id], p!.category) : undefined;
            const i = n++;
            return (
              <FadeIn key={id} delay={Math.min(60 + i * 50, 400)} duration={i < 10 ? 420 : 0} style={styles.row}>
                <ProductThumb category={p!.category} size={48} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.brand} numberOfLines={1}>
                    {p!.brand} · {CATEGORY_LABEL[p!.category]}
                  </Text>
                  <Text style={styles.name} numberOfLines={2}>
                    {p!.name}
                  </Text>
                  <View style={styles.metaRow}>
                    {ratings[id] && (
                      <SymbolView name={RATING_BADGE[ratings[id]]} size={12} tintColor={ratingTint(colors)[ratings[id]]} fallback={null} />
                    )}
                    <Text style={styles.meta}>
                      Used {u.count}× · last {u.last === today() ? 'today' : formatDate(u.last)}
                    </Text>
                  </View>
                </View>
                {exp && exp.status !== 'fresh' && (
                  <View style={[styles.badge, exp.status === 'expired' ? styles.badgeBad : styles.badgeSoon]}>
                    <Text style={[styles.badgeText, { color: exp.status === 'expired' ? colors.bad : colors.warn }]}>
                      {expiryLabel(exp)}
                    </Text>
                  </View>
                )}
              </FadeIn>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

const useStyles = createStyles((colors) => ({
  body: { padding: 20, paddingTop: 4, paddingBottom: 40 },
  summary: {
    flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: colors.inverse, borderRadius: radius + 4,
    borderCurve: 'continuous', paddingVertical: 18, paddingHorizontal: 20,
  },
  summaryBig: { color: '#fff', fontSize: 36, fontWeight: '900' },
  summaryText: { color: '#fff', fontSize: 16, fontWeight: '700', lineHeight: 21 },
  summaryMuted: { color: 'rgba(255,255,255,0.65)', fontSize: 13, fontWeight: '600' },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 24, marginBottom: 10, letterSpacing: -0.2 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius,
    borderCurve: 'continuous', paddingVertical: 12, paddingHorizontal: 14, marginBottom: 8, borderWidth: 1, borderColor: colors.line,
  },
  brand: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  name: { color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  meta: { color: colors.muted, fontSize: 12 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, maxWidth: 90 },
  badgeBad: { backgroundColor: colors.badSoft },
  badgeSoon: { backgroundColor: colors.peach },
  badgeText: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyIcon: {
    width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.roseSoft,
  },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: 16, textAlign: 'center' },
  emptyText: { color: colors.muted, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 6 },
}));
