import { StyleSheet, Text, View } from 'react-native';
import { CATEGORY_LABEL, TIER_LABEL } from '../data/products';
import { Recommendation } from '../recommend';
import { ProductThumb } from './ProductThumb';
import { colors, radius } from '../theme';

export function ProductCard({ rec, compact }: { rec: Recommendation; compact?: boolean }) {
  const { pick, alt, shadeTip, category } = rec;
  const p = pick.product;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <ProductThumb category={category} />
        <View style={{ flex: 1 }}>
          <View style={styles.topRow}>
            <Text style={styles.category}>{CATEGORY_LABEL[category].toUpperCase()}</Text>
            <Text style={styles.tier}>{TIER_LABEL[p.tier]}</Text>
          </View>
          <Text style={styles.brand}>{p.brand}</Text>
          <Text style={styles.name}>{p.name}</Text>
        </View>
      </View>
      {!compact && <Text style={styles.blurb}>{p.blurb}</Text>}

      {pick.reasons.length > 0 && (
        <View style={styles.chips}>
          {pick.reasons.slice(0, compact ? 2 : 4).map((r) => (
            <View key={r} style={styles.chip}>
              <Text style={styles.chipText}>✓ {r}</Text>
            </View>
          ))}
        </View>
      )}

      {shadeTip && (
        <View style={styles.shade}>
          <Text style={styles.shadeText}>🎨 {shadeTip}</Text>
        </View>
      )}

      {!compact && alt && (
        <Text style={styles.alt}>
          {alt.product.tier < p.tier ? 'Save' : alt.product.tier > p.tier ? 'Splurge' : 'Also try'}:{' '}
          <Text style={styles.altName}>
            {alt.product.brand} {alt.product.name}
          </Text>{' '}
          ({TIER_LABEL[alt.product.tier]})
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card, borderRadius: radius, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: colors.line,
  },
  head: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  category: { color: colors.rose, fontWeight: '700', fontSize: 11, letterSpacing: 1.5 },
  tier: { color: colors.good, fontWeight: '800', fontSize: 14 },
  brand: { color: colors.muted, fontSize: 13, marginTop: 4, fontWeight: '600' },
  name: { color: colors.ink, fontSize: 17, fontWeight: '700', marginTop: 2 },
  blurb: { color: colors.ink, fontSize: 15, lineHeight: 21, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: { backgroundColor: colors.goodSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { color: colors.good, fontSize: 12, fontWeight: '600' },
  shade: { backgroundColor: colors.peach, borderRadius: 10, padding: 10, marginTop: 10 },
  shadeText: { color: colors.ink, fontSize: 14, lineHeight: 19 },
  alt: { color: colors.muted, fontSize: 13, marginTop: 10, lineHeight: 18 },
  altName: { color: colors.ink, fontWeight: '600' },
});
