import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useProductImage } from '../beautyProducts';
import { Category } from '../data/products';
import { masonry } from '../masonry';
import { createStyles } from '../theme';
import { Image } from './CachedImage';
import { AddButton } from './ProductGrid';
import { SectionHeader } from './ProfileCards';
import { ProductThumb } from './ProductThumb';
import { useProductUse } from './ProductUse';

export type ProfileProduct = {
  id: string;
  name: string;
  category: Category;
  image?: string | null;
  brand: string;
  link?: string | null;
  /** A small label on the photo ("In 2 posts"). */
  label?: string;
};

const SHOWN = 6;

/** Products someone has used, on their profile, in the same staggered two columns as the feed, with a check in the corner of the ones you use. */
export function ProfileProducts({ title, items, empty, onAdd }: {
  title: string;
  items: ProfileProduct[];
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

function Tile({ p, aspect }: { p: ProfileProduct; aspect: number }) {
  const styles = useStyles();
  const uri = useProductImage(p.id, p.image);
  const { status, move } = useProductUse({ id: p.id, name: p.name, brand: p.brand, category: p.category, imageUrl: p.image, link: p.link });
  const using = status === 'using';
  const toggle = () => {
    if (!using) return move('using');
    Alert.alert(`Stop using ${p.name}?`, 'It moves to the products you’ve tried.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop using', onPress: () => move('tried') },
    ]);
  };
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View>
    <Pressable
      style={({ pressed }) => pressed && { opacity: 0.7 }}
      onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })}
      accessibilityRole="button"
      accessibilityLabel={[p.name, p.brand, p.label].filter(Boolean).join(', ')}
    >
      <View style={[styles.photo, { aspectRatio: aspect }]}>
        {uri && failed !== uri ? (
          <Image source={{ uri }} style={styles.img} resizeMode="contain" onError={() => setFailed(uri)} accessibilityIgnoresInvertColors />
        ) : (
          <ProductThumb category={p.category} size={84} />
        )}
        {!!p.label && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{p.label}</Text>
          </View>
        )}
      </View>
      <Text style={styles.name} numberOfLines={2}>{p.name}</Text>
    </Pressable>
      {/* Outside the tile's own button, so it's a separate tap target */}
      <View style={styles.check}>
        <AddButton on={using} onPress={toggle} label={using ? `Stop using ${p.name}` : `Add ${p.name} to what you’re using`} />
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  wrap: { paddingBottom: 12 },
  cols: { flexDirection: 'row', gap: 8, marginHorizontal: 8 },
  col: { flex: 1, gap: 24 },
  // White, so product photos (which come on white) blend into the tile.
  photo: {
    width: '100%', borderRadius: 20, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  img: { width: '82%', height: '82%' },
  badge: { position: 'absolute', left: 8, top: 8, borderRadius: 999, backgroundColor: colors.fill, paddingHorizontal: 9, paddingVertical: 4 },
  check: { position: 'absolute', right: 8, top: 8 },
  badgeText: { fontSize: 11, fontWeight: '600', color: colors.ink },
  name: { fontSize: 13, lineHeight: 17, fontWeight: '600', color: colors.ink, marginTop: 7, paddingHorizontal: 4 },
  note: { fontSize: 12, lineHeight: 17, color: colors.muted },
  none: { paddingHorizontal: 20, gap: 8, alignItems: 'flex-start', paddingBottom: 8 },
  link: { fontSize: 15, fontWeight: '500', color: colors.rose },
}));
