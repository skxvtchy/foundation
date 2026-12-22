import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useProductImage } from '../beautyProducts';
import { Category } from '../data/products';
import { masonry } from '../masonry';
import { createStyles, useTheme } from '../theme';
import { Image } from './CachedImage';
import { SectionHeader } from './ProfileCards';
import { ProductThumb } from './ProductThumb';

export type TriedProduct = {
  id: string;
  name: string;
  category: Category;
  image?: string | null;
  /** Under the name: the brand. */
  note: string;
  /** On the photo: how they've used it ("Using now", "Used 4×"). */
  used?: string;
  /** Still using it: the label is pink. */
  using?: boolean;
  stars?: number;
};

const SHOWN = 6;

/** Products someone has used, on their profile, in the same staggered two columns as the feed. */
export function TriedProducts({ title, items, empty, onAdd }: {
  title: string;
  items: TriedProduct[];
  /** Said when there are none; without it the section is left out. */
  empty?: string;
  onAdd?: () => void;
}) {
  const styles = useStyles();
  const [all, setAll] = useState(false);
  if (items.length === 0 && !empty) return null;
  return (
    <View style={styles.wrap}>
      <SectionHeader
        title={title}
        right={
          items.length > SHOWN ? (
            <Pressable onPress={() => setAll((v) => !v)} hitSlop={10} accessibilityRole="button">
              <Text style={styles.link}>{all ? 'Show less' : `See all ${items.length}`}</Text>
            </Pressable>
          ) : undefined
        }
      />
      {items.length === 0 && (
        <View style={styles.none}>
          <Text style={styles.note}>{empty}</Text>
          {onAdd && (
            <Pressable onPress={onAdd} hitSlop={10} accessibilityRole="button">
              <Text style={styles.link}>Add a product</Text>
            </Pressable>
          )}
        </View>
      )}
      <View style={styles.cols}>
        {masonry(all ? items : items.slice(0, SHOWN)).map((col, c) => (
          <View key={c} style={styles.col}>
            {col.map(({ item, aspect }) => (
              <Tile key={item.id} p={item} aspect={aspect} />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

function Tile({ p, aspect }: { p: TriedProduct; aspect: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const uri = useProductImage(p.id, p.image);
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <Pressable
      style={({ pressed }) => pressed && { opacity: 0.7 }}
      onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })}
      accessibilityRole="button"
      accessibilityLabel={[p.name, p.note, p.used, p.stars ? `${p.stars} stars` : ''].filter(Boolean).join(', ')}
    >
      <View style={[styles.photo, { aspectRatio: aspect }]}>
        {uri && failed !== uri ? (
          <Image source={{ uri }} style={styles.img} resizeMode="contain" onError={() => setFailed(uri)} accessibilityIgnoresInvertColors />
        ) : (
          <ProductThumb category={p.category} size={84} />
        )}
        {!!p.used && (
          <View style={[styles.badge, p.using && styles.badgeOn]}>
            <Text style={[styles.badgeText, p.using && { color: '#fff' }]}>{p.used}</Text>
          </View>
        )}
      </View>
      <Text style={styles.name} numberOfLines={2}>{p.name}</Text>
      <View style={styles.under}>
        <Text style={[styles.note, { flex: 1 }]} numberOfLines={1}>{p.note}</Text>
        {!!p.stars && (
          <>
            <SymbolView name={{ ios: 'star.fill', android: 'star', web: 'star' }} size={11} tintColor={colors.rose} fallback={null} />
            <Text style={styles.stars}>{p.stars}</Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  wrap: { paddingBottom: 12 },
  cols: { flexDirection: 'row', gap: 8, marginHorizontal: 8 },
  col: { flex: 1, gap: 18 },
  // White, so product photos (which come on white) blend into the tile.
  photo: {
    width: '100%', borderRadius: 20, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  img: { width: '82%', height: '82%' },
  badge: { position: 'absolute', left: 8, top: 8, borderRadius: 999, backgroundColor: colors.fill, paddingHorizontal: 9, paddingVertical: 4 },
  badgeOn: { backgroundColor: colors.rose },
  badgeText: { fontSize: 11, fontWeight: '600', color: colors.ink },
  name: { fontSize: 13, lineHeight: 17, fontWeight: '600', color: colors.ink, marginTop: 7, paddingHorizontal: 4 },
  under: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3, paddingHorizontal: 4 },
  note: { fontSize: 12, lineHeight: 17, color: colors.muted },
  stars: { fontSize: 12, fontWeight: '600', color: colors.ink },
  none: { paddingHorizontal: 20, gap: 8, alignItems: 'flex-start', paddingBottom: 8 },
  link: { fontSize: 15, fontWeight: '500', color: colors.rose },
}));
