import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useShelf } from '../shelf';
import { searchCatalog, useCatalog } from '../catalog';
import { PressableScale } from '../components/Motion';
import { AddButton, GridBadge, GridItem, GridSection, ProductGrid, RateStar, SearchField } from '../components/ProductGrid';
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
  onSubmitNew: () => void;
};

const RECENT_DAYS = 14;

/**
 * Everything you use or have used, in one grid: "Using now" (opened, or logged in the last two weeks)
 * and "Tried before". Search the catalog at the top to add a product you use or have used.
 */
export function YoursScreen({ entries, customProducts, ratings, opened, onSetOpened, premium, onOpen, onRate, onSubmitNew }: Props) {
  const styles = useStyles();
  const catalog = useCatalog();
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
    .filter((x) => !!x.p)
    .sort((a, b) => (usage[b.id]?.last ?? opened[b.id] ?? '').localeCompare(usage[a.id]?.last ?? opened[a.id] ?? ''));
  const isUsing = (id: string) =>
    place[id] === 'using' || (place[id] !== 'tried' && (!!opened[id] || (usage[id]?.last ?? '') >= since));

  const moveTo = (id: string, to: 'using' | 'tried') => {
    setPlace(id, to);
    // Using now tracks when you opened it (for expiry); moving it to Tried before stops that.
    if (to === 'using' && !opened[id]) onSetOpened(id, today());
    if (to === 'tried' && opened[id]) onSetOpened(id, null);
  };
  const menu = (id: string, name: string) =>
    Alert.alert(name, undefined, [
      isUsing(id) ? { text: 'Move to Tried before', onPress: () => moveTo(id, 'tried') } : { text: 'Move to Using now', onPress: () => moveTo(id, 'using') },
      { text: 'Remove from Yours', style: 'destructive', onPress: () => (setPlace(id, 'removed'), opened[id] && onSetOpened(id, null)) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  const addFromSearch = (id: string, name: string) =>
    Alert.alert(`Add ${name}`, 'Where does it go?', [
      { text: 'Using now', onPress: () => moveTo(id, 'using') },
      { text: 'Tried before', onPress: () => moveTo(id, 'tried') },
      { text: 'Cancel', style: 'cancel' },
    ]);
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

  const results = query.trim() ? searchCatalog(catalog, query).slice(0, 30) : [];

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <SearchField value={query} onChange={setQuery} placeholder="Add a product you use or have used" />

      {query.trim() ? (
        <>
          <GridSection title="Add to your products" right={`${results.length} found`} />
          <ProductGrid
            onPress={onOpen}
            items={results.map((p) => {
              const have = ids.includes(p.id);
              return {
                id: p.id,
                name: p.name,
                category: p.category,
                meta: p.brand,
                accessory: (
                  <AddButton
                    on={have}
                    onPress={() => (have ? onOpen(p.id) : addFromSearch(p.id, p.name))}
                    label={have ? `${p.name} is in your products` : `Add ${p.name} to your products`}
                  />
                ),
              };
            })}
          />
          <View style={styles.submit}>
            <Text style={styles.submitSub}>Not here?</Text>
            <PressableScale style={styles.submitBtn} onPress={onSubmitNew} accessibilityRole="button">
              <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={14} tintColor="#fff" />
              <Text style={styles.submitBtnText}>Submit a product</Text>
            </PressableScale>
          </View>
        </>
      ) : all.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Nothing here yet</Text>
          <Text style={styles.emptyText}>Search above for products you use now or have tried before, or log them on a day in your journal.</Text>
        </View>
      ) : (
        <>
          {using.length > 0 && (
            <>
              <Section
                title="Using now"
                editing={editing}
                onEdit={() => setEditing((e) => !e)}
                items={using.map(cell)}
                open={open.using}
                onToggle={() => setOpen((o) => ({ ...o, using: !o.using }))}
                onOpen={onOpen}
              />
            </>
          )}
          {tried.length > 0 && (
            <>
              <Section
                title="Tried before"
                editing={editing}
                onEdit={() => setEditing((e) => !e)}
                items={tried.map(cell)}
                open={open.tried}
                onToggle={() => setOpen((o) => ({ ...o, tried: !o.tried }))}
                onOpen={onOpen}
              />
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

/** A section that previews four products (2 by 2), or all of them in the grid once opened. */
function Section({
  title, items, open, onToggle, onOpen, editing, onEdit,
}: {
  title: string;
  editing: boolean;
  onEdit: () => void;
  items: GridItem[];
  open: boolean;
  onToggle: () => void;
  onOpen: (id: string) => void;
}) {
  const styles = useStyles();
  const more = items.length > 4;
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
  empty: { alignItems: 'center', gap: 6, paddingHorizontal: 32, paddingVertical: 40 },
  emptyTitle: { fontSize: 18, color: colors.ink },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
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
