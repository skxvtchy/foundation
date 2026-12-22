import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { CATEGORY_LABEL, Category } from '../data/products';
import { createStyles, radius, useTheme } from '../theme';
import { BottomSheet } from './BottomSheet';
import { PressableScale } from './Motion';
import { ProductThumb } from './ProductThumb';

type Item = { id: string; name: string; brand: string; category: Category; imageUrl?: string | null };

/** Rows shown at first, and added each time you scroll near the end. */
const PAGE = 25;

type Props = {
  visible: boolean;
  onClose: () => void;
  products: Item[];
  selected: string[];
  onToggle: (id: string) => void;
  /** Shown first, in this order (what you're using, your kit picks). */
  suggestedIds: string[];
  /** Nothing matches: add your own, starting from what was typed. */
  onAddOwn: (name: string) => void;
};

/** A searchable checklist of products: tick everything you used, then Done. */
export function ProductPickerSheet({ visible, onClose, products, selected, onToggle, suggestedIds, onAddOwn }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const q = query.trim().toLowerCase();

  // Searching: every match. Not searching: what you've ticked, then suggestions, then everything else.
  const list = useMemo(() => {
    const rank = (id: string) => (selected.includes(id) ? 0 : suggestedIds.includes(id) ? 1 : 2);
    return (q ? products.filter((p) => `${p.brand} ${p.name} ${CATEGORY_LABEL[p.category]}`.toLowerCase().includes(q)) : products)
      .slice()
      .sort((a, b) => rank(a.id) - rank(b.id));
  }, [products, q, selected, suggestedIds]);
  // One page at a time; the next loads as you scroll near the bottom.
  const page = list.slice(0, shown);

  const search = (text: string) => {
    setQuery(text);
    setShown(PAGE);
  };
  const close = () => {
    search('');
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={close} style={styles.sheet}>
      <View style={styles.head}>
        <Text style={styles.title}>Add products</Text>
        <Text style={styles.count}>{selected.length} selected</Text>
      </View>
      <View style={styles.search}>
        <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={15} tintColor={colors.muted} />
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={search}
          placeholder="Search products or brands"
          placeholderTextColor={colors.tertiary}
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      </View>

      <FlatList
        data={page}
        keyExtractor={(p) => p.id}
        onEndReached={() => shown < list.length && setShown((n) => n + PAGE)}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={20}
        contentContainerStyle={{ paddingBottom: 16 }}
        ListEmptyComponent={
          <Pressable onPress={() => (onAddOwn(query.trim()), close())} style={styles.empty} accessibilityRole="button">
            <Text style={styles.emptyText}>No matches.</Text>
            <Text style={styles.emptyLink}>Add “{query.trim()}” as your own product</Text>
          </Pressable>
        }
        renderItem={({ item: p, index }) => {
          const on = selected.includes(p.id);
          return (
            <Pressable
              onPress={() => onToggle(p.id)}
              style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { opacity: 0.7 }]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${p.brand} ${p.name}`}
            >
              <ProductThumb category={p.category} id={p.id} image={p.imageUrl} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{p.name}</Text>
                <Text style={styles.meta} numberOfLines={1}>{p.brand || CATEGORY_LABEL[p.category]}</Text>
              </View>
              <View style={[styles.check, on && styles.checkOn]}>
                {on && <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={12} weight="bold" tintColor="#fff" />}
              </View>
            </Pressable>
          );
        }}
      />

      <PressableScale style={styles.done} onPress={close} accessibilityRole="button">
        <Text style={styles.doneText}>Done</Text>
      </PressableScale>
    </BottomSheet>
  );
}

const useStyles = createStyles((colors) => ({
  sheet: { height: '86%', paddingBottom: 28 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 20, fontWeight: '600', color: colors.ink },
  count: { fontSize: 13, color: colors.muted },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 44, borderRadius: 999,
    backgroundColor: colors.fill, marginBottom: 8,
  },
  input: { flex: 1, fontSize: 16, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  name: { fontSize: 15, color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, marginTop: 1 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: colors.control, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  empty: { alignItems: 'center', paddingVertical: 28, gap: 4 },
  emptyText: { fontSize: 14, color: colors.muted },
  emptyLink: { fontSize: 15, fontWeight: '600', color: colors.rose },
  done: { marginTop: 10, backgroundColor: colors.inverse, borderRadius: radius + 999, paddingVertical: 16, alignItems: 'center' },
  doneText: { color: '#fff', fontSize: 16, fontWeight: '600' },
}));
