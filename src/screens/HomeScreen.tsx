import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FeedPost } from '../components/FeedPost';
import { FEED } from '../data/feed';
import { CATEGORY_LABEL, CustomProduct, findProduct } from '../data/products';
import { addDays, fromKey, today } from '../dates';
import { expiryInfo, expiryLabel } from '../expiry';
import { colors, radius, scriptFont } from '../theme';
import { JournalEntry, productUsage } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  customProducts: CustomProduct[];
  opened: Record<string, string>;
  onOpen: (screen: 'tryon' | 'myproducts') => void;
  onNewEntry: () => void;
};

const shortDate = (key: string) =>
  key === today() ? 'today' : fromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Products logged in the last 14 days, most-used first. */
function activeProducts(entries: JournalEntry[], custom: CustomProduct[]) {
  const since = addDays(today(), -13);
  const recent = entries.filter((e) => e.date >= since);
  return Object.entries(productUsage(recent))
    .map(([id, u]) => ({ id, ...u, product: findProduct(id, custom) }))
    .filter((x) => !!x.product)
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last));
}

/** Tracked products that are expired or about to be, soonest first. */
function expiringProducts(opened: Record<string, string>, custom: CustomProduct[]) {
  return Object.entries(opened)
    .map(([id, date]) => {
      const product = findProduct(id, custom);
      return product && { id, product, exp: expiryInfo(date, product.category) };
    })
    .filter((x) => !!x && x.exp.status !== 'fresh')
    .map((x) => x!)
    .sort((a, b) => a.exp.daysLeft - b.exp.daysLeft);
}

export function HomeScreen({ entries, customProducts, opened, onOpen, onNewEntry }: Props) {
  const active = activeProducts(entries, customProducts);
  const expiring = expiringProducts(opened, customProducts);
  const expiredCount = expiring.filter((x) => x.exp.status === 'expired').length;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.container}>
      <Text style={styles.logo}>Baddies</Text>

      {/* Actively using */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Actively using</Text>
        <Text style={styles.sectionMeta}>last 14 days</Text>
      </View>
      {active.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.activeScroll}
          contentContainerStyle={styles.activeRow}
        >
          {active.map(({ id, count, last, product }) => (
            <Pressable key={id} style={styles.activeCard} onPress={() => onOpen('myproducts')}>
              <Text style={styles.activeCat}>{CATEGORY_LABEL[product!.category]}</Text>
              {!!product!.brand && (
                <Text style={styles.activeBrand} numberOfLines={1}>
                  {product!.brand}
                </Text>
              )}
              <Text style={styles.activeName} numberOfLines={2}>
                {product!.name}
              </Text>
              <Text style={styles.activeUse}>
                {count}× · {shortDate(last)}
              </Text>
            </Pressable>
          ))}
          <Pressable style={[styles.activeCard, styles.activeAdd]} onPress={onNewEntry}>
            <Text style={styles.activeAddPlus}>+</Text>
            <Text style={styles.activeAddText}>Log today</Text>
          </Pressable>
        </ScrollView>
      ) : (
        <Pressable style={styles.activeEmpty} onPress={onNewEntry}>
          <Text style={styles.emptyText}>Log what you put on today and your go-to products show up here.</Text>
        </Pressable>
      )}

      {/* Expiry heads-up */}
      {expiring.length > 0 && (
        <Pressable style={styles.expiry} onPress={() => onOpen('myproducts')} accessibilityRole="button">
          <Text style={styles.expiryIcon}>⏳</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.expiryTitle}>
              {expiredCount > 0
                ? `${expiredCount} product${expiredCount === 1 ? ' has' : 's have'} expired`
                : `${expiring.length} product${expiring.length === 1 ? '' : 's'} expiring soon`}
            </Text>
            <Text style={styles.expirySub} numberOfLines={1}>
              {expiring[0].product.name} · {expiryLabel(expiring[0].exp).toLowerCase()}
              {expiring.length > 1 ? ` · +${expiring.length - 1} more` : ''}
            </Text>
          </View>
          <Text style={styles.expiryArrow}>→</Text>
        </Pressable>
      )}

      {/* Try-on banner */}
      <Pressable style={styles.banner} onPress={() => onOpen('tryon')}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>Try a look on your face</Text>
          <Text style={styles.bannerSub}>Upload a selfie, pick a style, see it in seconds.</Text>
        </View>
        <Text style={styles.bannerArrow}>→</Text>
      </Pressable>

      {/* Feed */}
      <Text style={[styles.sectionTitle, { marginBottom: 14 }]}>From the baddies</Text>
      {FEED.map((p) => (
        <FeedPost key={p.id} post={p} onTry={() => onOpen('tryon')} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48 },
  logo: { fontFamily: scriptFont, fontSize: 40, lineHeight: 64, color: colors.rose, marginBottom: 12 },

  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  sectionMeta: { fontSize: 13, color: colors.muted },

  activeScroll: { marginHorizontal: -20, marginBottom: 20 },
  activeRow: { paddingHorizontal: 20, gap: 10 },
  activeCard: {
    width: 150, backgroundColor: colors.card, borderRadius: radius, padding: 14,
    borderWidth: 1, borderColor: colors.line,
  },
  activeCat: { fontSize: 11, fontWeight: '700', color: colors.rose, letterSpacing: 0.8, textTransform: 'uppercase' },
  activeBrand: { fontSize: 13, color: colors.muted, marginTop: 8 },
  activeName: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 2, minHeight: 38 },
  activeUse: { fontSize: 12, color: colors.muted, marginTop: 10, fontWeight: '600' },
  activeAdd: { width: 110, alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: colors.rose },
  activeAddPlus: { fontSize: 28, color: colors.rose, fontWeight: '300' },
  activeAddText: { fontSize: 13, color: colors.rose, fontWeight: '700', marginTop: 2 },
  activeEmpty: {
    backgroundColor: colors.card, borderRadius: radius, padding: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 20,
  },
  emptyText: { fontSize: 13, color: colors.muted, lineHeight: 18 },

  expiry: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.badSoft,
    borderRadius: radius, padding: 14, marginBottom: 12,
  },
  expiryIcon: { fontSize: 22 },
  expiryTitle: { color: colors.bad, fontSize: 15, fontWeight: '800' },
  expirySub: { color: colors.ink, fontSize: 13, marginTop: 2 },
  expiryArrow: { color: colors.bad, fontSize: 20, fontWeight: '700' },

  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.rose,
    borderRadius: radius, padding: 16, marginBottom: 28,
  },
  bannerTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  bannerSub: { color: '#FFE4EC', fontSize: 13, marginTop: 2 },
  bannerArrow: { color: '#fff', fontSize: 22, fontWeight: '700' },
});
