import { useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBeautyProduct } from '../beautyProducts';
import { CATEGORY_LABEL, CustomProduct, findProduct } from '../data/products';
import { STAR_WORDS } from '../ranking';
import { createStyles, useTheme } from '../theme';
import { Rating } from '../useAppData';
import { Image } from './CachedImage';
import { PressableScale } from './Motion';
import { ProductThumb } from './ProductThumb';

type Props = {
  /** The product being rated; null hides the sheet. */
  productId: string | null;
  ratings: Record<string, Rating>;
  notes: Record<string, string>;
  customProducts: CustomProduct[];
  /** Rated: stars and an optional note. */
  onDone: (id: string, stars: Rating, note: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
};

/** Rate a product: 1–5 stars, plus an optional note. */
export function RateSheet(props: Props) {
  const styles = useStyles();
  const { productId, onClose } = props;
  return (
    <Modal visible={!!productId} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
        {/* Remount per product so every rating starts fresh. */}
        {productId && <Sheet key={productId} {...props} productId={productId} />}
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Sheet({ productId, ratings, notes, customProducts, onDone, onRemove, onClose }: Props & { productId: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const product = findProduct(productId, customProducts);
  const { product: shop, loading } = useBeautyProduct(productId);
  const [stars, setStars] = useState<Rating | null>(ratings[productId] ?? null);
  const [note, setNote] = useState(notes[productId] ?? '');
  const rated = !!ratings[productId];
  const image = shop?.imageUrl ?? product?.imageUrl ?? null;
  const name = product?.name ?? shop?.name;
  const category = product?.category ?? shop?.category;
  // Never leave just a dark screen: show a spinner while the product loads, and a way out if it's gone.
  if (!name || !category) {
    return (
      <View style={[styles.sheet, styles.sheetEmpty, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.grabber} />
        {loading ? (
          <ActivityIndicator color={colors.rose} />
        ) : (
          <>
            <Text style={styles.question}>Couldn’t find this product</Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" style={styles.footer}>
              <Text style={styles.footerText}>Close</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.grabber} />
      <View style={styles.productHead}>
        {image ? (
          <View style={styles.thumb}>
            <Image source={{ uri: image }} style={styles.thumbImg} resizeMode="contain" accessibilityIgnoresInvertColors />
          </View>
        ) : (
          <ProductThumb category={category} id={productId} size={64} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={2}>{name}</Text>
          <Text style={styles.brand} numberOfLines={1}>
            {[product?.brand ?? shop?.brand, CATEGORY_LABEL[category]].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>

      <Text style={styles.question}>How was it?</Text>
      <View style={styles.stars} accessibilityRole="radiogroup">
        {([1, 2, 3, 4, 5] as Rating[]).map((n) => (
          <Pressable
            key={n}
            onPress={() => setStars(n)}
            hitSlop={6}
            style={({ pressed }) => pressed && { transform: [{ scale: 0.9 }] }}
            accessibilityRole="radio"
            accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`}
            accessibilityState={{ selected: stars === n }}
          >
            <SymbolView
              name={stars && stars >= n ? { ios: 'star.fill', android: 'star', web: 'star' } : { ios: 'star', android: 'star_outline', web: 'star_outline' }}
              size={40}
              tintColor={stars && stars >= n ? '#F5A524' : colors.control}
            />
          </Pressable>
        ))}
      </View>
      <Text style={styles.starWord}>{stars ? STAR_WORDS[stars - 1] : 'Tap a star'}</Text>

      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Add a note (optional): how it felt, what it’s good for…"
        placeholderTextColor={colors.tertiary}
        style={styles.note}
        multiline
        maxLength={500}
        accessibilityLabel="Note"
      />

      <PressableScale
        style={[styles.save, !stars && { opacity: 0.35 }]}
        disabled={!stars}
        onPress={() => stars && onDone(productId, stars, note)}
        accessibilityRole="button"
      >
        <Text style={styles.saveText}>{rated ? 'Save' : 'Rate it'}</Text>
      </PressableScale>
      <View style={styles.footer}>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
          <Text style={styles.footerText}>Cancel</Text>
        </Pressable>
        {rated && (
          <Pressable onPress={() => onRemove(productId)} hitSlop={8} accessibilityRole="button">
            <Text style={styles.removeText}>Remove rating</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.bg, borderCurve: 'continuous',
    borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 10,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: -4 },
  },
  sheetEmpty: { minHeight: 180, alignItems: 'center' },
  grabber: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 16 },
  productHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: {
    width: 64, height: 64, borderRadius: 16, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  thumbImg: { width: 54, height: 54 },
  name: { fontSize: 17, color: colors.ink, fontWeight: '600' },
  brand: { fontSize: 13, color: colors.muted, marginTop: 3 },
  question: { fontSize: 22, fontWeight: '700', color: colors.ink, textAlign: 'center', marginTop: 24 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 14 },
  starWord: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 10, fontWeight: '500' },
  note: {
    marginTop: 18, minHeight: 84, maxHeight: 140, borderRadius: 18, backgroundColor: colors.fill, paddingHorizontal: 16,
    paddingTop: 14, paddingBottom: 14, fontSize: 15, color: colors.ink, textAlignVertical: 'top',
  },
  save: { marginTop: 16, height: 54, borderRadius: 999, backgroundColor: colors.inverse, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, paddingHorizontal: 6 },
  footerText: { color: colors.muted, fontWeight: '600', fontSize: 15 },
  removeText: { color: colors.bad, fontWeight: '600', fontSize: 15 },
}));
