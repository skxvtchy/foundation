import { SymbolView } from 'expo-symbols';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { BeautyProduct, beautyProductsPage } from '../beautyProducts';
import { PressableScale } from '../components/Motion';
import { ProductGridSkeleton } from '../components/Skeleton';
import { AddButton, ProductGrid, SearchField } from '../components/ProductGrid';
import { CATEGORY_LABEL, CustomProduct } from '../data/products';
import { today } from '../dates';
import { nearEnd, usePaged } from '../paging';
import { createStyles, useTheme } from '../theme';

const FILTERS = [
  { key: 'makeup', label: 'Makeup' },
  { key: 'skincare', label: 'Skincare' },
  { key: 'all', label: 'All' },
] as const;
type Filter = (typeof FILTERS)[number]['key'];

type Props = {
  customProducts: CustomProduct[];
  /** productId → date opened: products you're using now. */
  opened: Record<string, string>;
  onSetOpened: (id: string, date: string | null) => void;
  /** Tapping a product opens its page. */
  onOpen: (id: string) => void;
  /** Opens the add-a-product sheet (saved to your own account only): the fallback when Amazon has nothing. */
  /** Opens the add-product sheet, starting from the search text. */
  onSubmitNew: (query?: string) => void;
};

/**
 * The shop: the products in Supabase's beauty_products table as a clean two-column grid, searched and
 * filtered on the server and loaded a page at a time as you scroll. The + adds one to what you're using.
 * A search that comes up short can "Submit a product": it's looked up on Amazon and added to the shop.
 */
export function ShopScreen({ opened, onSetOpened, onOpen, onSubmitNew }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { saveCustomProduct } = useApp();
  // ?shop=makeup (from Ranked's "See all") opens the Shop on that filter.
  const { shop } = useLocalSearchParams<{ shop?: string }>();
  const asked = FILTERS.find((f) => f.key === shop)?.key;
  const [filter, setFilter] = useState<Filter>(asked ?? 'makeup');
  const [shopParam, setShopParam] = useState(shop);
  if (shop !== shopParam) {
    setShopParam(shop);
    if (asked) setFilter(asked);
  }
  const [query, setQuery] = useState('');
  const q = query.trim();
  const fetchPage = useCallback(
    (offset: number, limit: number) => beautyProductsPage({ query: q, kind: q ? 'all' : filter }, offset, limit),
    [q, filter],
  );
  const full = usePaged<BeautyProduct>(fetchPage, (p) => p.id, { limit: 24, delay: q ? 300 : 0 });
  const everything = full.items ?? [];
  const toggle = (p: BeautyProduct) => {
    const using = !!opened[p.id];
    // Saved on your account so the rest of the app (Yours, expiry, ranking) knows what it is.
    if (!using) saveCustomProduct({ id: p.id, name: p.name, brand: p.brand, category: p.category, imageUrl: p.imageUrl });
    onSetOpened(p.id, using ? null : today());
  };
  const onScroll = (e: { nativeEvent: Parameters<typeof nearEnd>[0] }) => {
    if (nearEnd(e.nativeEvent)) full.loadMore();
  };
  const nothing = !!q && full.items !== null && everything.length === 0;

  return (
    <ScrollView
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onScroll={onScroll}
      scrollEventThrottle={200}
      refreshControl={<RefreshControl refreshing={full.refreshing} onRefresh={full.refresh} tintColor={colors.rose} colors={[colors.rose]} />}
    >
      <SearchField value={query} onChange={setQuery} placeholder="Search products or brands" />
      {!query.trim() && (
        <View style={styles.filters}>
          {FILTERS.map((f) => {
            const on = f.key === filter;
            return (
              <Pressable key={f.key} onPress={() => setFilter(f.key)} style={styles.filter} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Text style={[styles.filterText, on && styles.filterOn]}>{f.label}</Text>
                {on && <View style={styles.underline} />}
              </Pressable>
            );
          })}
        </View>
      )}

      {everything.length > 0 && (
        <>
          <ProductGrid
            onPress={onOpen}
            items={everything.map((p) => {
              const using = !!opened[p.id];
              return {
                id: p.id,
                name: p.name,
                category: p.category,
                image: p.imageUrl,
                meta: p.brand || CATEGORY_LABEL[p.category],
                accessory: (
                  <AddButton
                    on={using}
                    onPress={() => toggle(p)}
                    label={using ? `Stop using ${p.name}` : `Add ${p.name} to what you’re using`}
                  />
                ),
              };
            })}
          />
        </>
      )}
      {/* Loading: grey cells shaped like products (a full screen first, then a row at a time) */}
      {!full.done && !full.error && <ProductGridSkeleton count={everything.length ? 2 : 6} />}

      {/* Can't find it? The add-product sheet looks it up on Amazon, starting from this search. */}
      {(full.done || !!full.error) && <View style={styles.submit}>
        <Text style={styles.submitTitle}>{nothing ? `No match for “${q}”` : 'Can’t find a product?'}</Text>
        <Text style={styles.submitSub}>Look it up on Amazon and add it in a tap.</Text>
        <PressableScale style={styles.submitBtn} onPress={() => onSubmitNew(q)} accessibilityRole="button">
          <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={14} tintColor="#fff" />
          <Text style={styles.submitBtnText}>Add a product</Text>
        </PressableScale>
      </View>}
    </ScrollView>
  );
}

const useStyles = createStyles((colors) => ({
  body: { paddingBottom: 120 },
  filters: { flexDirection: 'row', paddingHorizontal: 20 },
  filter: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  filterText: { fontSize: 15, color: colors.muted },
  filterOn: { color: colors.ink, fontWeight: '500' },
  underline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: colors.ink },
  submit: { alignItems: 'center', paddingHorizontal: 32, paddingTop: 32, gap: 6 },
  submitTitle: { fontSize: 17, color: colors.ink, textAlign: 'center' },
  submitSub: { fontSize: 13, color: colors.muted, textAlign: 'center', lineHeight: 18 },
  submitBtn: {
    flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.inverse, borderRadius: 999,
    paddingHorizontal: 20, paddingVertical: 13, marginTop: 10,
  },
  submitBtnText: { color: '#fff', fontSize: 15, fontWeight: '500' },
  submitBusy: { opacity: 0.7 },
  submitError: { color: colors.rose },
  submitAlt: { fontSize: 14, color: colors.muted, textDecorationLine: 'underline', marginTop: 10 },
}));
