import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BeautyProduct, PersonalProduct, lookUpOnAmazon } from '../beautyProducts';
import { CATEGORY_LABEL, Category, KIT_SECTIONS } from '../data/products';
import { createStyles, useTheme } from '../theme';
import { Image } from './CachedImage';
import { GlassIconButton } from './GlassIconButton';
import { FadeIn, PressableScale } from './Motion';
import { Skeleton } from './Skeleton';
import { ProductThumb } from './ProductThumb';

type Props = {
  open: boolean;
  /** Start with this search (e.g. what was typed in the Shop) and run it straight away. */
  initialQuery?: string;
  /** Picks a product found on Amazon (already in the shop); the caller goes on to rate it. */
  onPick: (p: BeautyProduct) => void;
  /** Adds a product from another shop's link to the person's own list (never the shop); the caller goes on to rate it. */
  onPersonal: (p: { name: string; brand: string; category: Category; imageUrl: string | null; link: string }) => void;
  onClose: () => void;
};

/** Add a product: look it up on Amazon by name or by pasting its link, with its photo. */
export function AddProductSheet({ open, initialQuery, onPick, onPersonal, onClose }: Props) {
  const styles = useStyles();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      {/* The whole sheet moves up with the keyboard, so nothing hides behind it. */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.wrap}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
        {open && <Sheet initialQuery={initialQuery} onPick={onPick} onPersonal={onPersonal} onClose={onClose} />}
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A pasted Amazon link (full or amzn.to / a.co short link) rather than words. */
const isLink = (t: string) => /^https?:\/\//i.test(t.trim()) || /^(www\.)?([a-z0-9-]+\.)*(amazon\.[a-z.]+|amzn\.[a-z]+|a\.co)\//i.test(t.trim());

type Search = { q: string; state: 'busy' | 'done' | 'error'; results: BeautyProduct[]; personal?: PersonalProduct | null; message?: string };

const CATEGORIES = KIT_SECTIONS.flatMap((s) => s.categories);

function Sheet({ initialQuery, onPick, onPersonal, onClose }: Omit<Props, 'open'>) {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery?.trim() ?? '');
  const [search, setSearch] = useState<Search | null>(null);
  const latest = useRef('');
  const link = isLink(query);

  // Each lookup is a paid Amazon search, so it runs when asked (Return or the button), not per keystroke.
  const run = async (text = query) => {
    const q = text.trim();
    if (!q || (search?.q === q && search.state !== 'error')) return;
    latest.current = q;
    setSearch({ q, state: 'busy', results: [] });
    try {
      const { products, personal } = await lookUpOnAmazon(q);
      if (latest.current === q) setSearch({ q, state: 'done', results: products, personal });
    } catch (e) {
      if (latest.current === q) setSearch({ q, state: 'error', results: [], message: e instanceof Error ? e.message : String(e) });
    }
  };
  // Opened from a Shop search: look it up right away.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !initialQuery?.trim()) return;
    started.current = true;
    run(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const busy = search?.state === 'busy';
  const go = (text: string) => {
    setQuery(text);
    run(text);
  };

  return (
    <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.grabber} />
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Add a product</Text>
          <Text style={styles.subtitle}>Search Amazon, or paste any product link</Text>
        </View>
        <GlassIconButton icon={{ ios: 'xmark', android: 'close', web: 'close' }} onPress={onClose} accessibilityLabel="Close" size={38} />
      </View>

      <View style={[styles.search, link && styles.searchLink]}>
        <SymbolView
          name={link ? { ios: 'link', android: 'link', web: 'link' } : { ios: 'magnifyingglass', android: 'search', web: 'search' }}
          size={17}
          tintColor={link ? colors.rose : colors.muted}
        />
        <TextInput
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            // Cleared: back to the start, not the last search's results or error.
            if (!t.trim()) {
              latest.current = '';
              setSearch(null);
            }
          }}
          onSubmitEditing={() => run()}
          placeholder="e.g. CeraVe cleanser, or a link"
          placeholderTextColor={colors.tertiary}
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
          autoFocus={!initialQuery}
          autoCapitalize="none"
          maxLength={2000}
          accessibilityLabel="Product name or link"
        />
        {!!query.trim() && (
          <PressableScale
            style={[styles.go, busy && { opacity: 0.5 }]}
            onPress={() => run()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={link ? 'Add from link' : 'Search'}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <SymbolView name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }} size={15} weight="bold" tintColor="#fff" />
            )}
          </PressableScale>
        )}
      </View>
      {link && !search && <Text style={styles.linkNote}>{/amazon\.|amzn\.|a\.co\//i.test(query) ? 'Amazon link: we’ll add that exact product.' : 'Shop link: it’ll go on your own list.'}</Text>}

      <ScrollView
        style={styles.results}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {!search ? (
          <FadeIn>
            <Text style={styles.section}>Popular brands</Text>
            <View style={styles.chips}>
              {BRANDS.map((b) => (
                <Pressable key={b} onPress={() => go(b)} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.6 }]} accessibilityRole="button">
                  <Text style={styles.chipText}>{b}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.section}>Add from Amazon</Text>
            <View style={styles.steps}>
              {STEPS.map((st, i) => (
                <View key={st.label} style={styles.step}>
                  <View style={styles.stepIcon}>
                    <SymbolView name={st.icon} size={18} tintColor={colors.rose} />
                  </View>
                  <Text style={styles.stepNum}>{i + 1}</Text>
                  <Text style={styles.stepText}>{st.label}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.stepsNote}>Links from other shops work too. Those go on your own list, not the shop.</Text>
          </FadeIn>
        ) : busy ? (
          <View style={styles.grid} accessibilityLabel="Searching" accessible>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={styles.card}>
                <View style={styles.skelPhoto} />
                <Skeleton width="90%" height={12} style={{ marginTop: 2 }} />
                <Skeleton width="60%" height={12} style={{ marginTop: 8 }} />
                <Skeleton width="100%" height={34} radius={999} style={{ marginTop: 12 }} />
              </View>
            ))}
          </View>
        ) : search.state === 'error' ? (
          <FadeIn style={styles.hintBox}>
            <View style={styles.hintIcon}>
              <SymbolView name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }} size={22} tintColor={colors.rose} />
            </View>
            <Text style={styles.hintTitle}>Couldn’t look that up</Text>
            <Text style={styles.hintText}>{search.message}</Text>
            <Pressable onPress={() => run(search.q)} hitSlop={8} accessibilityRole="button">
              <Text style={styles.retry}>Try again</Text>
            </Pressable>
          </FadeIn>
        ) : search.personal ? (
          <FadeIn>
            <PersonalCard key={search.personal.link} product={search.personal} onAdd={onPersonal} />
          </FadeIn>
        ) : search.results.length === 0 ? (
          <FadeIn style={styles.hintBox}>
            <View style={styles.hintIcon}>
              <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={22} tintColor={colors.rose} />
            </View>
            <Text style={styles.hintTitle}>{isLink(search.q) ? 'Couldn’t find that product' : `Nothing found for “${search.q}”`}</Text>
            <Text style={styles.hintText}>Try the brand plus the product name, or paste its link.</Text>
          </FadeIn>
        ) : (
          <FadeIn>
            <Text style={styles.section}>
              {search.results.length} result{search.results.length === 1 ? '' : 's'} from Amazon
            </Text>
            <View style={styles.grid}>
              {search.results.map((p) => (
                <PressableScale
                  key={p.id}
                  onPress={() => onPick(p)}
                  style={styles.card}
                  scaleTo={0.97}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${p.brand} ${p.name}`}
                >
                  <View style={styles.photoWrap}>
                    {p.imageUrl ? (
                      <Image source={{ uri: p.imageUrl }} style={styles.photo} resizeMode="contain" accessibilityIgnoresInvertColors />
                    ) : (
                      <ProductThumb category={p.category} size={56} />
                    )}
                  </View>
                  <Text style={styles.meta} numberOfLines={1}>{(p.brand || CATEGORY_LABEL[p.category]).toUpperCase()}</Text>
                  <Text style={styles.name} numberOfLines={2}>{p.name}</Text>
                  <View style={styles.addPill}>
                    <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={12} weight="bold" tintColor="#fff" />
                    <Text style={styles.addPillText}>Add</Text>
                  </View>
                </PressableScale>
              ))}
            </View>
            {!isLink(search.q) && (
              <View style={styles.tip}>
                <SymbolView name={{ ios: 'link', android: 'link', web: 'link' }} size={15} tintColor={colors.rose} />
                <Text style={styles.tipText}>Not the right one? Paste the product’s link above. Amazon works best.</Text>
              </View>
            )}
          </FadeIn>
        )}
      </ScrollView>
    </View>
  );
}

const BRANDS = ['CeraVe', 'The Ordinary', 'La Roche-Posay', 'Rare Beauty', 'Fenty Beauty', 'e.l.f.', 'Glow Recipe', 'Maybelline'];
const STEPS: { icon: SymbolViewProps['name']; label: string }[] = [
  { icon: { ios: 'square.and.arrow.up', android: 'share', web: 'share' }, label: 'Tap Share on the product' },
  { icon: { ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' }, label: 'Copy link' },
  { icon: { ios: 'arrow.down.doc', android: 'content_paste', web: 'content_paste' }, label: 'Paste it above' },
];

/** A product from another shop's link: shown with its photo, saved to your own list only. */
function PersonalCard({ product: p, onAdd }: { product: PersonalProduct; onAdd: Props['onPersonal'] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const guess = p.category && CATEGORIES.includes(p.category) ? p.category : null;
  const [category, setCategory] = useState<Category | null>(guess);
  return (
    <View style={styles.personal}>
      <View style={styles.personalTop}>
        <View style={[styles.photoWrap, styles.personalPhoto]}>
          {p.imageUrl ? (
            <Image source={{ uri: p.imageUrl }} style={styles.photo} resizeMode="contain" accessibilityIgnoresInvertColors />
          ) : (
            <ProductThumb category={category ?? 'moisturizer'} size={56} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={3}>{p.name}</Text>
          {!!p.brand && <Text style={styles.meta} numberOfLines={1}>{p.brand}</Text>}
          <View style={styles.privateRow}>
            <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={11} tintColor={colors.muted} />
            <Text style={styles.privateText}>Only on your list, not in the shop</Text>
          </View>
        </View>
      </View>
      <Text style={styles.kindLabel}>What kind is it?</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.kinds} keyboardShouldPersistTaps="handled">
        {CATEGORIES.map((c) => {
          const on = c === category;
          return (
            <Pressable
              key={c}
              onPress={() => setCategory(c)}
              style={[styles.kind, on && styles.kindOn]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.kindText, on && styles.kindTextOn]}>{CATEGORY_LABEL[c]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <PressableScale
        style={[styles.addPill, styles.personalAdd, !category && { opacity: 0.35 }]}
        disabled={!category}
        onPress={() => category && onAdd({ name: p.name, brand: p.brand, category, imageUrl: p.imageUrl, link: p.link })}
        accessibilityRole="button"
      >
        <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={12} weight="bold" tintColor="#fff" />
        <Text style={styles.addPillText}>Add to my products</Text>
      </PressableScale>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10, height: '88%' },
  grabber: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 4 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14 },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 3 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, paddingLeft: 16, paddingRight: 6, height: 54,
    borderRadius: 999, backgroundColor: colors.fill, borderWidth: 1.5, borderColor: 'transparent',
  },
  searchLink: { borderColor: colors.rose, backgroundColor: colors.roseSoft },
  searchInput: { flex: 1, fontSize: 16, color: colors.ink, height: '100%' },
  go: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
  linkNote: { fontSize: 13, color: colors.rose, fontWeight: '500', marginTop: 8, paddingHorizontal: 32 },
  results: { flex: 1, marginTop: 6 },
  section: { fontSize: 13, fontWeight: '700', color: colors.muted, letterSpacing: 0.2, marginTop: 18, marginBottom: 10, paddingHorizontal: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.control,
  },
  chipText: { fontSize: 14, fontWeight: '500', color: colors.ink },
  steps: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  step: { flex: 1, alignItems: 'center', backgroundColor: colors.fill, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 8 },
  stepIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  stepNum: { fontSize: 11, fontWeight: '800', color: colors.rose, marginTop: 10 },
  stepText: { fontSize: 13, fontWeight: '500', color: colors.ink, textAlign: 'center', marginTop: 2, lineHeight: 17 },
  stepsNote: { fontSize: 13, lineHeight: 18, color: colors.muted, paddingHorizontal: 20, marginTop: 12 },
  skelPhoto: { aspectRatio: 1, borderRadius: 14, backgroundColor: colors.fill, marginBottom: 10 },
  retry: { fontSize: 15, fontWeight: '600', color: colors.rose, marginTop: 6 },
  hintBox: { alignItems: 'center', paddingHorizontal: 36, paddingTop: 40, paddingBottom: 20, gap: 8 },
  hintIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  hintTitle: { fontSize: 17, fontWeight: '600', color: colors.ink, textAlign: 'center' },
  hintText: { fontSize: 14, lineHeight: 20, color: colors.muted, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 10 },
  card: {
    width: '48%', flexGrow: 1, maxWidth: '50%', backgroundColor: colors.card, borderRadius: 20, padding: 10,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  photoWrap: {
    aspectRatio: 1, borderRadius: 14, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 10,
  },
  photo: { width: '86%', height: '86%' },
  name: { fontSize: 14, lineHeight: 18, color: colors.ink, fontWeight: '500', minHeight: 36 },
  meta: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4, color: colors.muted, marginBottom: 3 },
  addPill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 10,
    backgroundColor: colors.inverse, borderRadius: 999, paddingVertical: 9,
  },
  addPillText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  personal: { marginHorizontal: 16, marginTop: 4, padding: 14, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  personalTop: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  personalPhoto: { width: 96, marginBottom: 0 },
  privateRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  privateText: { fontSize: 12, color: colors.muted },
  kindLabel: { fontSize: 13, fontWeight: '700', color: colors.muted, marginTop: 16, marginBottom: 8 },
  kinds: { gap: 8 },
  kind: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.fill, borderWidth: 1.5, borderColor: 'transparent' },
  kindOn: { borderColor: colors.rose, backgroundColor: colors.roseSoft },
  kindText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  kindTextOn: { color: colors.rose },
  personalAdd: { marginTop: 14, paddingVertical: 12 },
  tip: {
    flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginHorizontal: 16, marginTop: 16, padding: 14,
    borderRadius: 16, backgroundColor: colors.roseSoft,
  },
  tipText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.ink },
}));
