import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CATEGORY_LABEL, CustomProduct, KIT_SECTIONS, Profile, findProduct } from '../data/products';
import { formatDate } from '../dates';
import { recommend } from '../recommend';
import { colors, radius } from '../theme';
import { JournalEntry, Rating, productUsage } from '../useAppData';

type Props = {
  profile: Profile;
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  customProducts: CustomProduct[];
  onRate: (id: string, rating: Rating | null) => void;
};

const RATINGS: { value: Rating; label: string }[] = [
  { value: 'love', label: '❤️ Love' },
  { value: 'ok', label: '👍 OK' },
  { value: 'nope', label: '👎 Not for me' },
];

export function MyProductsScreen({ profile, entries, ratings, customProducts, onRate }: Props) {
  const usage = productUsage(entries);
  const triedIds = Array.from(new Set([...Object.keys(usage), ...Object.keys(ratings)]));
  const tried = triedIds
    .map((id) => ({ id, p: findProduct(id, customProducts), u: usage[id] }))
    .filter((x) => !!x.p)
    .sort((a, b) => (b.u?.last ?? '').localeCompare(a.u?.last ?? '') || (b.u?.count ?? 0) - (a.u?.count ?? 0));

  const loved = tried.filter((t) => ratings[t.id] === 'love').length;
  const notTried = KIT_SECTIONS.flatMap((s) => s.categories)
    .map((c) => recommend(profile, c)?.pick.product)
    .filter((p) => !!p && !triedIds.includes(p.id));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.kicker}>MY PRODUCTS</Text>
        <Text style={styles.title}>What you’ve tried</Text>
        <Text style={styles.sub}>
          {tried.length} tried · {loved} loved. Products you log in your journal show up here automatically.
        </Text>

        {tried.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              Nothing yet — add a journal entry with the products you used, or mark kit products as tried below.
            </Text>
          </View>
        )}

        {tried.map(({ id, p, u }) => (
          <View key={id} style={styles.card}>
            <Text style={styles.cat}>{CATEGORY_LABEL[p!.category].toUpperCase()}</Text>
            <Text style={styles.name}>
              {p!.brand ? `${p!.brand} ` : ''}
              {p!.name}
            </Text>
            <Text style={styles.usage}>
              {u
                ? `Used ${u.count}× · first ${formatDate(u.first)} · last ${formatDate(u.last)}`
                : 'Marked as tried'}
            </Text>
            <View style={styles.ratings}>
              {RATINGS.map((r) => {
                const on = ratings[id] === r.value;
                return (
                  <Pressable
                    key={r.value}
                    onPress={() => onRate(id, on ? null : r.value)}
                    style={[styles.rateBtn, on && styles.rateOn]}
                  >
                    <Text style={[styles.rateText, on && { color: '#fff' }]}>{r.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        {notTried.length > 0 && (
          <>
            <Text style={styles.section}>From your kit — not tried yet</Text>
            {notTried.map((p) => (
              <View key={p!.id} style={styles.todoRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.todoCat}>{CATEGORY_LABEL[p!.category]}</Text>
                  <Text style={styles.todoName}>
                    {p!.brand} {p!.name}
                  </Text>
                </View>
                <Pressable style={styles.triedBtn} onPress={() => onRate(p!.id, 'ok')}>
                  <Text style={styles.triedText}>Tried it</Text>
                </Pressable>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  link: { color: colors.rose, fontSize: 16, fontWeight: '600' },
  body: { padding: 20, paddingBottom: 40 },
  kicker: { color: colors.rose, fontWeight: '700', letterSpacing: 1.5, fontSize: 12, marginBottom: 6 },
  title: { fontSize: 26, fontWeight: '800', color: colors.ink },
  sub: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 16 },
  empty: { backgroundColor: colors.roseSoft, borderRadius: radius, padding: 16 },
  emptyText: { color: colors.ink, lineHeight: 21 },
  card: {
    backgroundColor: colors.card, borderRadius: radius, padding: 14, marginBottom: 10, borderWidth: 1,
    borderColor: colors.line,
  },
  cat: { color: colors.rose, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  name: { color: colors.ink, fontSize: 16, fontWeight: '700', marginTop: 4 },
  usage: { color: colors.muted, fontSize: 13, marginTop: 4 },
  ratings: { flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' },
  rateBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line },
  rateOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  rateText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 24, marginBottom: 6 },
  todoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  todoCat: { color: colors.rose, fontSize: 12, fontWeight: '700' },
  todoName: { color: colors.ink, fontSize: 15, marginTop: 2 },
  triedBtn: { backgroundColor: colors.goodSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  triedText: { color: colors.good, fontWeight: '700', fontSize: 13 },
});
