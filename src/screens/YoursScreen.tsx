import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useShelf } from '../shelf';
import { BeautyProduct, beautyProductsPage, isBeautyId } from '../beautyProducts';
import { PressableScale } from '../components/Motion';
import { AddButton, GridBadge, GridItem, GridSection, ProductGrid, RateStar, SearchField } from '../components/ProductGrid';
import { ProductGridSkeleton } from '../components/Skeleton';
import { CATEGORY_LABEL, CustomProduct, findProduct } from '../data/products';
import { addDays, today } from '../dates';
import { expiryInfo, expiryLabel } from '../expiry';
import { createStyles, useTheme } from '../theme';
import { JournalEntry, Rating, productUsage } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  customProducts: CustomProduct[];
  ratings: Record<string, Rating>;
  opened: Record<string, string>;
  onSetOpened: (id: string, date: string | null) => void;
  /** Expiry badges are Premium. */
  premium: boolean;
  onOpen: (id: string) => void;
  onRate: (id: string) => void;
  onSubmitNew: (query?: string) => void;
  /** Keeps a Shop product on your account, so the rest of the app knows its name and photo. */
  onSave: (p: CustomProduct) => void;
};

const RECENT_DAYS = 14;

/**
 * Everything you use or have used, in one grid: "Using now" (opened, or logged in the last two weeks)
 * and "Products you’ve tried". Search the catalog at the top to add a product you use or have used.
 */
export function YoursScreen({ entries, customProducts, ratings, opened, onSetOpened, premium, onOpen, onRate, onSubmitNew, onSave }: Props) {
  const styles = useStyles();
  const [query, setQuery] = useState('');
  // Each section shows four products (2 by 2) until you tap See all.
  const [open, setOpen] = useState<{ using: boolean; tried: boolean }>({ using: false, tried: false });
  const usage = productUsage(entries);
  const since = addDays(today(), -(RECENT_DAYS - 1));

  // Your own sorting wins: products you moved or added by hand, minus ones you removed.
  const { place, setPlace } = useShelf();
  const [editing, setEditing] = useState(false);
  const ids = [...new Set([...Object.keys(opened), ...Object.keys(usage), ...Object.keys(ratings), ...Object.keys(place)])].filter(
    (id) => place[id] !== 'removed',
  );
  const all = ids
    .map((id) => ({ id, p: findProduct(id, customProducts) }))
    // Real products only: a Shop listing, or one added from a link. Hand-typed ones have neither.
    .filter((x) => !!x.p && (isBeautyId(x.id) || !!x.p.link))
    .sort((a, b) => (usage[b.id]?.last ?? opened[b.id] ?? '').localeCompare(usage[a.id]?.last ?? opened[a.id] ?? ''));
  const isUsing = (id: string) =>
    place[id] === 'using' || (place[id] !== 'tried' && (!!opened[id] || (usage[id]?.last ?? '') >= since));

  const moveTo = (id: string, to: 'using' | 'tried') => {
    setPlace(id, to);
    // Using now tracks when you opened it (for expiry); moving it to Tried stops that.
    if (to === 'using' && !opened[id]) onSetOpened(id, today());
    if (to === 'tried' && opened[id]) onSetOpened(id, null);
  };
  const menu = (id: string, name: string) =>
    Alert.alert(name, undefined, [
      isUsing(id) ? { text: 'Move to Tried', onPress: () => moveTo(id, 'tried') } : { text: 'Move to Using now', onPress: () => moveTo(id, 'using') },
      { text: 'Remove from Yours', style: 'destructive', onPress: () => (setPlace(id, 'removed'), opened[id] && onSetOpened(id, null)) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  const addFromSearch = (p: BeautyProduct) => {
    const add = (to: 'using' | 'tried') => {
      if (!findProduct(p.id, customProducts)) onSave({ id: p.id, name: p.name, brand: p.brand, category: p.category, imageUrl: p.imageUrl });
      moveTo(p.id, to);
    };
    Alert.alert(`Add ${p.name}`, 'Where does it go?', [
      { text: 'Using now', onPress: () => add('using') },
      { text: 'Tried', onPress: () => add('tried') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };
  const using = all.filter((x) => isUsing(x.id));
  const tried = all.filter((x) => !isUsing(x.id));

  const cell = ({ id, p }: (typeof all)[number]) => {
    const exp = premium && opened[id] ? expiryInfo(opened[id], p!.category) : undefined;
    const u = usage[id];
    return {
      id,
      name: p!.name,
      category: p!.category,
      image: p!.imageUrl ?? undefined,
      meta: `${p!.brand || CATEGORY_LABEL[p!.category]}${u ? ` · used ${u.count}×` : ''}`,
      badge: exp && exp.status !== 'fresh' ? <GridBadge text={expiryLabel(exp)} tone="warn" /> : undefined,
      accessory: editing ? (
        <MenuButton onPress={() => menu(id, p!.name)} label={`Options for ${p!.name}`} />
      ) : ratings[id] ? undefined : (
        <RateStar onPress={() => onRate(id)} label={`Rate ${p!.name}`} />
      ),
    };
  };

  // Searches the whole Shop, a moment after you stop typing.
  const q = query.trim();
  const [found, setFound] = useState<{ q: string; list: BeautyProduct[] } | null>(null);
  useEffect(() => {
    if (!q) return;
    let live = true;
    const t = setTimeout(() => {
      beautyProductsPage({ query: q, kind: 'all' }, 0, 30).then(
        (list) => live && setFound({ q, list }),
        () => live && setFound({ q, list: [] }),
      );
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);
  const searching = found?.q !== q;
  const results = found?.list ?? [];

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <SearchField value={query} onChange={setQuery} placeholder="Add a product you use or have used" />

      {query.trim() ? (
        <>
          <GridSection title="Add to your products" right={searching ? 'Searching…' : `${results.length} found`} />
          {searching ? (
            <ProductGridSkeleton count={4} />
          ) : (
          <ProductGrid
            onPress={onOpen}
            items={results.map((p) => {
              const have = ids.includes(p.id);
              return {
                id: p.id,
                name: p.name,
                category: p.category,
                image: p.imageUrl ?? undefined,
                meta: p.brand,
                accessory: (
                  <AddButton
                    on={have}
                    onPress={() => (have ? onOpen(p.id) : addFromSearch(p))}
                    label={have ? `${p.name} is in your products` : `Add ${p.name} to your products`}
                  />
                ),
              };
            })}
          />
          )}
          <View style={styles.submit}>
            <Text style={styles.submitSub}>Not here?</Text>
            <PressableScale style={styles.submitBtn} onPress={() => onSubmitNew(query)} accessibilityRole="button">
              <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={14} tintColor="#fff" />
              <Text style={styles.submitBtnText}>Submit a product</Text>
            </PressableScale>
          </View>
        </>
      ) : (
        <>
          <Section
            title="Using now"
            empty="Products you use now show up here. Search above to add one."
            editing={editing}
            onEdit={() => setEditing((e) => !e)}
            items={using.map(cell)}
            open={open.using}
            onToggle={() => setOpen((o) => ({ ...o, using: !o.using }))}
            onOpen={onOpen}
          />
          <Section
            title="Products you’ve tried"
            empty="Used something before? Search above, add it and pick Tried."
            editing={editing}
            onEdit={() => setEditing((e) => !e)}
            items={tried.map(cell)}
            open={open.tried}
            onToggle={() => setOpen((o) => ({ ...o, tried: !o.tried }))}
            onOpen={onOpen}
          />
        </>
      )}
    </ScrollView>
  );
}

/** A section that previews four products (2 by 2), or all of them in the grid once opened. */
function Section({
  title, empty, items, open, onToggle, onOpen, editing, onEdit,
}: {
  title: string;
  /** Shown while there's nothing in it. */
  empty: string;
  editing: boolean;
  onEdit: () => void;
  items: GridItem[];
  open: boolean;
  onToggle: () => void;
  onOpen: (id: string) => void;
}) {
  const styles = useStyles();
  const more = items.length > 4;
  if (items.length === 0) {
    return (
      <>
        <GridSection title={title} />
        <Text style={styles.emptyText}>{empty}</Text>
      </>
    );
  }
  return (
    <>
      {/* Edit: each product gets a menu to move it between lists or remove it */}
      <GridSection title={`${title} · ${items.length}`} right={editing ? 'Done' : 'Edit'} onRight={onEdit} />
      {open || editing ? <ProductGrid onPress={onOpen} items={items} /> : <ProductGrid onPress={onOpen} items={items.slice(0, 4)} />}
      {more && !editing && (
        <Pressable onPress={onToggle} style={styles.seeAll} accessibilityRole="button">
          <Text style={styles.seeAllText}>{open ? 'Show less' : `See all ${items.length}`}</Text>
        </Pressable>
      )}
    </>
  );
}

const useStyles = createStyles((colors) => ({
  menuBtn: { alignSelf: 'flex-start', paddingHorizontal: 4, paddingVertical: 6 },
  body: { paddingBottom: 120 },
  seeAll: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 },
  seeAllText: { fontSize: 14, fontWeight: '600', color: colors.rose },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, paddingHorizontal: 20, paddingBottom: 12 },
  submit: { alignItems: 'center', paddingTop: 24, gap: 8 },
  submitSub: { fontSize: 13, color: colors.muted },
  submitBtn: {
    flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.inverse, borderRadius: 999,
    paddingHorizontal: 20, paddingVertical: 13,
  },
  submitBtnText: { color: '#fff', fontSize: 15, fontWeight: '500' },
}));

/** The "…" on a product while editing: move it between lists or remove it. */
function MenuButton({ onPress, label }: { onPress: () => void; label: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={8} style={styles.menuBtn} accessibilityRole="button" accessibilityLabel={label}>
      <SymbolView name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }} size={15} weight="bold" tintColor={colors.ink} />
    </Pressable>
  );
}
