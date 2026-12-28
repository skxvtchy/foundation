import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { GuideProduct, LookGuide } from '../copyLook';
import { customLook } from '../data/looks';
import { CATEGORY_LABEL, Profile, TIER_LABEL } from '../data/products';
import { recommend } from '../recommend';
import { createStyles, radius, useTheme } from '../theme';
import { Image } from './CachedImage';

type Props = {
  guide: LookGuide;
  /** Your face after each step, from the blank canvas on. Missing ones show no photo. */
  photos?: (string | null)[];
  /** The step photos are being made. */
  making?: boolean;
  /** Runs before a product page opens, to close whatever is on top. */
  onLeave?: () => void;
};

/** A copied look, step by step: what to do, which products, your own face after each step, and a tick for what's done. */
export function GuideSteps({ guide, photos = [], making, onLeave }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { profile } = useApp();
  const [done, setDone] = useState<number[]>([]);
  const steps = customLook(guide.description, guide).steps;
  const toggle = (i: number) => setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]));
  return (
    <View>
      <View style={styles.progressRow}>
        <Text style={styles.progressText}>{done.length === steps.length ? 'All done. Looking good!' : `${done.length} of ${steps.length} steps done`}</Text>
      </View>
      <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: steps.length, now: done.length }}>
        <View style={[styles.bar, { width: `${(done.length / steps.length) * 100}%` }]} />
      </View>
      {steps.map((s, i) => {
        const checked = done.includes(i);
        const photo = photos[i];
        // Step 0 is the blank canvas, which the look itself has no products for.
        const products = i > 0 ? (guide.steps[i - 1]?.products ?? []) : [];
        return (
          <View key={s.title} style={styles.card}>
            <Pressable onPress={() => toggle(i)} style={styles.head} accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={`Step ${i}, ${s.title}`}>
              <View style={{ flex: 1 }}>
                <Text style={styles.num}>Step {i}</Text>
                <Text style={styles.title}>{s.title}</Text>
              </View>
              <View style={[styles.tick, checked && styles.tickOn]}>
                {checked && <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={13} tintColor="#fff" fallback={null} />}
              </View>
            </Pressable>
            {photo ? (
              // Try-on links carry a signature after the #, which isn't part of the picture's address.
              <Image source={{ uri: photo.split('#')[0] }} style={styles.photo} />
            ) : making ? (
              <View style={[styles.photo, styles.pending]}>
                <ActivityIndicator color={colors.rose} />
                <Text style={styles.pendingText}>Putting this step on your face…</Text>
              </View>
            ) : null}
            <Text style={styles.tip}>{s.tip}</Text>
            {products.map((p, n) => (
              <ProductRow key={n} product={p} profile={profile} onLeave={onLeave} />
            ))}
          </View>
        );
      })}
    </View>
  );
}

/** Kinds the catalog has no category of their own for, so its pick would be a different product. */
const NO_MATCH = /highlight|contour|lip ?liner/i;

/** What was worn, then the closest thing in Baddies that suits you. */
function ProductRow({ product: p, profile, onLeave }: { product: GuideProduct; profile: Profile | null; onLeave?: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const pick = profile && !NO_MATCH.test(p.type) && recommend(profile, p.category)?.pick.product;
  return (
    <View style={styles.product}>
      <View style={[styles.swatch, p.hex ? { backgroundColor: p.hex } : null]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.productType}>{p.type || CATEGORY_LABEL[p.category]}</Text>
        {!!p.shade && <Text style={styles.productShade}>{p.shade}</Text>}
        {!!p.seenName && <Text style={styles.productShade}>Shown: {p.seenName}</Text>}
        {pick && (
          <Pressable
            onPress={() => {
              onLeave?.();
              router.push({ pathname: '/product/[id]', params: { id: pick.id } });
            }}
            hitSlop={6}
            style={styles.match}
            accessibilityRole="link"
          >
            <Text style={styles.matchText}>
              For you: {pick.brand} {pick.name} · {TIER_LABEL[pick.tier]}
            </Text>
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={11} tintColor={colors.rose} fallback={null} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, marginBottom: 8 },
  progressText: { fontSize: 14, fontWeight: '600', color: colors.ink, fontVariant: ['tabular-nums'] },
  track: { height: 5, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden', marginBottom: 14 },
  bar: { height: '100%', borderRadius: 3, backgroundColor: colors.rose },
  card: {
    backgroundColor: colors.card, borderRadius: radius + 4, borderCurve: 'continuous', padding: 14, marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  num: { color: colors.rose, fontWeight: '600', fontSize: 13 },
  title: { color: colors.ink, fontWeight: '700', fontSize: 17, marginTop: 1 },
  tick: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: colors.fill, marginBottom: 10 },
  pending: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  pendingText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  tip: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  product: { flexDirection: 'row', gap: 12, marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  swatch: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.fill, borderWidth: 1, borderColor: colors.line },
  productType: { fontSize: 15, fontWeight: '600', color: colors.ink },
  productShade: { fontSize: 13, color: colors.muted, marginTop: 1, lineHeight: 18 },
  match: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  matchText: { fontSize: 13, fontWeight: '600', color: colors.rose, flexShrink: 1 },
}));
