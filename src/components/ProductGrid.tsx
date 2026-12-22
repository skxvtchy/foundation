import { SymbolView } from 'expo-symbols';
import { ReactNode, useState } from 'react';
import { useProductImage } from '../beautyProducts';
import { Image } from './CachedImage';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Category } from '../data/products';
import { createStyles, useTheme } from '../theme';
import { PressableScale } from './Motion';
import { ProductThumb } from './ProductThumb';

export type GridItem = {
  id: string;
  name: string;
  /** Second line: brand, price, score… */
  meta: string;
  category: Category;
  /** A product photo; without one the category icon is shown. */
  image?: string | null;
  /** Shown over the top-left of the picture (a rank, "Expires soon"). */
  badge?: ReactNode;
  /** Shown over the top-right of the picture: the item's rating. */
  rating?: ReactNode;
  /** Under the second line: stars, a note. */
  extra?: ReactNode;
  /** Bottom-right control: a +, a score, a Rate button. */
  accessory?: ReactNode;
};

/** The Products tab's two-column grid: big picture, name, one line of detail and a control. */
/** columns 3 is a compact row (smaller pictures, no control), used for short previews with "See all". */
export function ProductGrid({ items, onPress, columns = 2 }: { items: GridItem[]; onPress?: (id: string) => void; columns?: 2 | 3 }) {
  const styles = useStyles();
  const compact = columns === 3;
  return (
    <View style={styles.grid}>
      {items.map((it, i) => (
        <Pressable
          key={it.id}
          style={({ pressed }) => [
            styles.cell,
            compact && { width: '33.333%' },
            i % columns !== columns - 1 && styles.cellLeft,
            pressed && onPress && { opacity: 0.85 },
          ]}
          onPress={onPress ? () => onPress(it.id) : undefined}
          disabled={!onPress}
          accessibilityRole={onPress ? 'button' : undefined}
          accessibilityLabel={`${it.name}, ${it.meta}`}
        >
          <View style={[styles.artPad, compact && { padding: 8 }]}>
            <View style={styles.art}>
            <GridPhoto item={it} size={compact ? 56 : 92} />
            {it.badge ? <View style={styles.badge}>{it.badge}</View> : null}
            {it.rating ? <View style={styles.rating}>{it.rating}</View> : null}
            </View>
          </View>
          <View style={[styles.info, compact && { paddingHorizontal: 10 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, compact && { fontSize: 13 }]} numberOfLines={2}>{it.name}</Text>
              <Text style={styles.meta} numberOfLines={1}>{it.meta}</Text>
              {it.extra}
            </View>
            {compact ? null : it.accessory}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** The photo filling the cell (looked up by id if the item came without one), or the category icon. */
function GridPhoto({ item, size }: { item: GridItem; size: number }) {
  const styles = useStyles();
  const uri = useProductImage(item.id, item.image);
  const [failed, setFailed] = useState<string | null>(null);
  if (!uri || failed === uri) return <ProductThumb category={item.category} size={size} />;
  return <Image source={{ uri }} style={styles.photo} resizeMode="contain" onError={() => setFailed(uri)} accessibilityIgnoresInvertColors />;
}

/** A section title above a grid, matching the grid's edges. */
export function GridSection({ title, right, onRight }: { title: string; right?: string; onRight?: () => void }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {right && onRight ? (
        <Pressable onPress={onRight} hitSlop={10} accessibilityRole="button">
          <Text style={[styles.sectionRight, styles.sectionLink]}>{right}</Text>
        </Pressable>
      ) : right ? (
        <Text style={styles.sectionRight}>{right}</Text>
      ) : null}
    </View>
  );
}

/** Small text pill for a grid badge. */
export function GridBadge({ text, tone = 'light' }: { text: string; tone?: 'light' | 'dark' | 'warn' }) {
  const styles = useStyles();
  return (
    <View style={[styles.pill, tone === 'dark' && styles.pillDark, tone === 'warn' && styles.pillWarn]}>
      <Text style={[styles.pillText, tone !== 'light' && { color: '#fff' }]}>{text}</Text>
    </View>
  );
}

/** The round + / ✓ button on a grid cell. */
export function AddButton({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <PressableScale style={[styles.add, on && styles.addOn]} onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}>
      <SymbolView
        name={on ? { ios: 'checkmark', android: 'check', web: 'check' } : { ios: 'plus', android: 'add', web: 'add' }}
        size={14}
        weight="medium"
        tintColor={on ? '#fff' : colors.ink}
      />
    </PressableScale>
  );
}

/** Rounded search field used above the product grids. */
export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.search}>
      <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={16} tintColor={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.tertiary}
        style={styles.searchInput}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="while-editing"
        accessibilityLabel={placeholder}
      />
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: colors.line },
  cell: { width: '50%', borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 14 },
  cellLeft: { borderRightWidth: 1, borderRightColor: colors.line },
  // The picture fills its cell, with the same gap on every side, and the icon sits dead center.
  artPad: { width: '100%', padding: 10 },
  art: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '90%', height: '90%' },
  badge: { position: 'absolute', top: 8, left: 8 },
  rating: { position: 'absolute', top: 8, right: 8 },
  info: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 14 },
  name: { fontSize: 14, color: colors.ink, lineHeight: 18 },
  meta: { fontSize: 12, color: colors.muted, marginTop: 3 },
  section: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 22, paddingBottom: 10 },
  sectionTitle: { fontSize: 17, color: colors.ink },
  sectionRight: { fontSize: 13, color: colors.muted },
  sectionLink: { color: colors.rose, fontWeight: '500' },
  pill: { backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: colors.line },
  pillDark: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  pillWarn: { backgroundColor: colors.warn, borderColor: colors.warn },
  add: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
    alignItems: 'center', justifyContent: 'center',
  },
  addOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginTop: 14, marginBottom: 12, paddingHorizontal: 14,
    height: 42, borderRadius: 999, backgroundColor: colors.fill,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink },
  pillText: { fontSize: 11, color: colors.ink, fontVariant: ['tabular-nums'] },
}));

/** The round ☆ button on a grid cell: rate this product. */
export function RateStar({ onPress, label }: { onPress: () => void; label: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <PressableScale style={styles.add} onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}>
      <SymbolView name={{ ios: 'star', android: 'star_outline', web: 'star_outline' }} size={15} weight="medium" tintColor={colors.rose} />
    </PressableScale>
  );
}
