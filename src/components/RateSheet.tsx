import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CATEGORY_LABEL, CustomProduct, findProduct } from '../data/products';
import { BUCKETS, groups } from '../ranking';
import { createStyles } from '../theme';
import { Rating } from '../useAppData';
import { ProductThumb } from './ProductThumb';

type Props = {
  /** The product being rated; null hides the sheet. */
  productId: string | null;
  ratings: Record<string, Rating>;
  ranking: string[];
  customProducts: CustomProduct[];
  /** Rated: its group and its place inside that group (0 = best). */
  onDone: (id: string, bucket: Rating, index: number) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
};

/** Beli-style rating: "How was it?", then "Which do you prefer?" until the product finds its place. */
export function RateSheet(props: Props) {
  const styles = useStyles();
  const { productId, onClose } = props;
  return (
    <Modal visible={!!productId} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      {/* Remount per product so every rating starts at step one. */}
      {productId && <Sheet key={productId} {...props} productId={productId} />}
    </Modal>
  );
}

function Sheet({ productId, ratings, ranking, customProducts, onDone, onRemove, onClose }: Props & { productId: string }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const product = findProduct(productId, customProducts);
  const [bucket, setBucket] = useState<Rating | null>(null);
  // Binary search over the others in the group: the answer lies in [lo, hi].
  const [lo, setLo] = useState(0);
  const [hi, setHi] = useState(0);

  const others = bucket ? groups(ranking.filter((x) => x !== productId), omit(ratings, productId))[bucket] : [];
  const mid = Math.floor((lo + hi) / 2);
  const rival = others[mid] ? findProduct(others[mid], customProducts) : undefined;

  const choose = (b: Rating) => {
    const pool = groups(ranking.filter((x) => x !== productId), omit(ratings, productId))[b];
    if (pool.length === 0) return onDone(productId, b, 0);
    setBucket(b);
    setLo(0);
    setHi(pool.length);
  };

  // `better`: the new product beats the one it's compared with.
  const answer = (better: boolean) => {
    const nextLo = better ? lo : mid + 1;
    const nextHi = better ? mid : hi;
    if (nextLo >= nextHi) return onDone(productId, bucket!, nextLo);
    setLo(nextLo);
    setHi(nextHi);
  };

  if (!product) return null;
  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.grabber} />
      {!bucket ? (
        <>
          <View style={styles.productRow}>
            <ProductThumb category={product.category} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={styles.brand}>{product.brand ? `${product.brand} · ` : ''}{CATEGORY_LABEL[product.category]}</Text>
              <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
            </View>
          </View>
          <Text style={styles.question}>How was it?</Text>
          <View style={styles.buckets}>
            {BUCKETS.map((b) => (
              <Pressable key={b.value} onPress={() => choose(b.value)} style={styles.bucket} accessibilityRole="button" accessibilityLabel={b.label}>
                <View style={[styles.bucketDot, { backgroundColor: b.soft, borderColor: b.color }, ratings[productId] === b.value && { backgroundColor: b.color }]} />
                <Text style={styles.bucketLabel}>{b.label}</Text>
              </Pressable>
            ))}
          </View>
          {ratings[productId] && (
            <Pressable onPress={() => onRemove(productId)} style={styles.remove} accessibilityRole="button">
              <Text style={styles.removeText}>Remove rating</Text>
            </Pressable>
          )}
        </>
      ) : (
        <>
          <Text style={styles.question}>Which do you prefer?</Text>
          <View style={styles.versus}>
            <Choice product={product} onPress={() => answer(true)} />
            <Text style={styles.or}>or</Text>
            {rival && <Choice product={rival} onPress={() => answer(false)} />}
          </View>
          <View style={styles.footer}>
            <Pressable onPress={() => onDone(productId, bucket, mid)} hitSlop={8} accessibilityRole="button">
              <Text style={styles.footerText}>Too tough</Text>
            </Pressable>
            <Pressable onPress={() => setBucket(null)} hitSlop={8} accessibilityRole="button">
              <Text style={styles.footerText}>Back</Text>
            </Pressable>
          </View>
        </>
      )}
      <Pressable onPress={onClose} style={styles.cancel} accessibilityRole="button">
        <Text style={styles.cancelText}>Cancel</Text>
      </Pressable>
    </View>
  );
}

function Choice({ product, onPress }: { product: { name: string; brand: string; category: Parameters<typeof ProductThumb>[0]['category'] }; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.choice, pressed && styles.choicePressed]} accessibilityRole="button" accessibilityLabel={`${product.brand} ${product.name}`}>
      <ProductThumb category={product.category} size={64} />
      <Text style={styles.choiceBrand} numberOfLines={1}>{product.brand}</Text>
      <Text style={styles.choiceName} numberOfLines={3}>{product.name}</Text>
    </Pressable>
  );
}

function omit(r: Record<string, Rating>, id: string) {
  const copy = { ...r };
  delete copy[id];
  return copy;
}

const useStyles = createStyles((colors) => ({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.bg,
    borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 10,
  },
  grabber: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 16 },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  brand: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  name: { fontSize: 17, color: colors.ink, fontWeight: '800', marginTop: 2 },
  question: { fontSize: 22, fontWeight: '800', color: colors.ink, textAlign: 'center', marginTop: 22, marginBottom: 18 },
  buckets: { flexDirection: 'row', justifyContent: 'space-around' },
  bucket: { alignItems: 'center', gap: 10, width: 100 },
  bucketDot: { width: 58, height: 58, borderRadius: 29, borderWidth: 3 },
  bucketLabel: { fontSize: 13, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  remove: { alignSelf: 'center', marginTop: 20, padding: 6 },
  removeText: { color: colors.bad, fontWeight: '700', fontSize: 14 },
  versus: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  or: { fontSize: 13, color: colors.muted, fontWeight: '700' },
  choice: {
    flex: 1, alignItems: 'center', backgroundColor: colors.card, borderRadius: 18, paddingVertical: 18,
    paddingHorizontal: 12, gap: 6, minHeight: 180,
  },
  choicePressed: { backgroundColor: colors.roseSoft, transform: [{ scale: 0.98 }] },
  choiceBrand: { fontSize: 12, color: colors.muted, fontWeight: '600', marginTop: 6 },
  choiceName: { fontSize: 14, color: colors.ink, fontWeight: '800', textAlign: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, paddingHorizontal: 6 },
  footerText: { color: colors.muted, fontWeight: '700', fontSize: 14 },
  cancel: { alignSelf: 'center', marginTop: 18, padding: 8 },
  cancelText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
}));
