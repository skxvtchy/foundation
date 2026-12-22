import { router, useLocalSearchParams } from 'expo-router';
import { Image } from '../../components/CachedImage';
import { GlassIconButton } from '../../components/GlassIconButton';
import { PostComments, productCommentsId } from '../../components/PostComments';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openProductLink } from '../../amazon';
import { useApp } from '../../AppDataContext';
import { isBeautyId, useBeautyProduct } from '../../beautyProducts';
import { CatalogProduct, ratingSummary, useCatalog } from '../../catalog';
import { PressableScale } from '../../components/Motion';
import { ProductThumb } from '../../components/ProductThumb';
import { Screen } from '../../components/Screen';
import { Skeleton } from '../../components/Skeleton';
import { CATEGORY_LABEL, TIER_LABEL, findProduct } from '../../data/products';
import { today } from '../../dates';
import { CONCERN_LABEL, SKIN_LABEL } from '../../screens/ProductsScreen';
import { createStyles, radius, useTheme } from '../../theme';

type Key = { icon: SymbolViewProps['name']; label: string };

const TAG_ICON: Record<string, Key> = {
  'fragrance-free': { icon: { ios: 'nose', android: 'air', web: 'air' }, label: 'Fragrance-free' },
  vegan: { icon: { ios: 'leaf', android: 'eco', web: 'eco' }, label: 'Vegan' },
  'cruelty-free': { icon: { ios: 'hare', android: 'pets', web: 'pets' }, label: 'Cruelty-free' },
  'non-comedogenic': { icon: { ios: 'circle.dotted', android: 'blur_circular', web: 'blur_circular' }, label: 'Won’t clog pores' },
  spf: { icon: { ios: 'sun.max', android: 'light_mode', web: 'light_mode' }, label: 'Has SPF' },
};

/** Who and what a product is for, as icons: skin types, concerns, beginner-friendly, price, tags. */
function keysFor(p: CatalogProduct): Key[] {
  const out: Key[] = [];
  out.push({
    icon: { ios: 'person.crop.circle', android: 'face', web: 'face' },
    label: p.skin.length ? p.skin.map((s) => SKIN_LABEL[s].replace(' skin', '')).join(', ') + ' skin' : 'All skin types',
  });
  for (const c of p.concerns) out.push({ icon: { ios: 'target', android: 'my_location', web: 'my_location' }, label: `Good for ${CONCERN_LABEL[c].toLowerCase()}` });
  if (p.beginner) out.push({ icon: { ios: 'hand.thumbsup', android: 'thumb_up', web: 'thumb_up' }, label: 'Beginner-friendly' });
  if (p.coverage) out.push({ icon: { ios: 'circle.lefthalf.filled', android: 'contrast', web: 'contrast' }, label: `${p.coverage[0].toUpperCase()}${p.coverage.slice(1)} coverage` });
  for (const t of p.tags) if (TAG_ICON[t]) out.push(TAG_ICON[t]);
  out.push({ icon: { ios: 'tag', android: 'sell', web: 'sell' }, label: `${TIER_LABEL[p.tier]} · ${['', 'under ~$15', '~$15–35', '$35+'][p.tier]}` });
  return out;
}

/** One product: what it is, who it's for, its ingredients and what everyone thinks of it. */
export default function ProductRoute() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const catalog = useCatalog();
  const { customProducts, opened, setOpened, ratings, saveCustomProduct } = useApp();
  // A product from the full catalog ("obf:<barcode>"), loaded from the server.
  const { product: full, loading: fullLoading } = useBeautyProduct(id);
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof ratingSummary>>>(null);

  useEffect(() => {
    if (id) ratingSummary(id).then(setSummary);
  }, [id]);

  const fromCatalog = catalog.find((p) => p.id === id);
  const custom = !fromCatalog && !full ? findProduct(id ?? '', customProducts) : undefined;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/products'));
  const buyLink = full?.link ?? custom?.link ?? null;
  if (!fromCatalog && !custom && !full) {
    return fullLoading ? (
      // Loading: the page itself, with grey blocks where the photo, text, buttons and cards will be.
      <Screen scrolls>
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body} scrollEnabled={false}>
          <View style={styles.bar}>
            <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={close} accessibilityLabel="Back" />
          </View>
          <View style={styles.art} accessibilityLabel="Loading product" accessible>
            <Skeleton width="70%" height="85%" radius={16} />
          </View>
          <Skeleton width="30%" height={14} style={{ marginTop: 22 }} />
          <Skeleton width="80%" height={26} style={{ marginTop: 8 }} />
          <Skeleton width="40%" height={13} style={{ marginTop: 8 }} />
          <View style={styles.actions}>
            <Skeleton height={50} radius={999} style={{ flex: 1 }} width={undefined} />
            <Skeleton height={50} radius={999} style={{ flex: 1 }} width={undefined} />
          </View>
          <Skeleton width={110} height={17} style={styles.section} />
          <Skeleton height={96} radius={radius} />
          <Skeleton width={150} height={17} style={styles.section} />
          <Skeleton height={86} radius={radius} />
        </ScrollView>
      </Screen>
    ) : null;
  }
  const name = fromCatalog?.name ?? full?.name ?? custom!.name;
  const brand = fromCatalog?.brand ?? full?.brand ?? custom!.brand;
  const category = fromCatalog?.category ?? full?.category ?? custom!.category;
  const using = !!opened[id!];
  const mine = ratings[id!];
  // Full-catalog products are saved on your account before you use or rate them, so the rest of the
  // app knows what they are.
  const remember = () => {
    if (full && !findProduct(full.id, customProducts)) saveCustomProduct({ id: full.id, name, brand, category, imageUrl: full.imageUrl });
  };
  const ingredients = fromCatalog?.ingredients?.length ? fromCatalog.ingredients.join(', ') : full?.ingredientsText;

  return (
    <Screen scrolls>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.body}
        // The comment box sits at the bottom: keep it above the keyboard.
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {/* Room for the pinned back button below. */}
        <View style={styles.bar}>
          <View style={styles.barSpace} />
        </View>

        <View style={styles.art}>
          {(full?.imageUrl ?? custom?.imageUrl) ? (
            <Image source={{ uri: (full?.imageUrl ?? custom?.imageUrl)! }} style={styles.photo} resizeMode="contain" accessibilityIgnoresInvertColors />
          ) : (
            <ProductThumb category={category} id={id} size={140} />
          )}
        </View>

        <Text style={styles.brand}>{brand || CATEGORY_LABEL[category]}</Text>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.cat}>
          {CATEGORY_LABEL[category]}
          {fromCatalog ? ` · ${TIER_LABEL[fromCatalog.tier]}` : full ? (full.quantity ? ` · ${full.quantity}` : '') : isBeautyId(id!) ? '' : ' · Added by you'}
        </Text>
        {fromCatalog?.blurb ? <Text style={styles.blurb}>{fromCatalog.blurb}</Text> : null}

        <View style={styles.actions}>
          <PressableScale
            style={[styles.btn, styles.btnDark]}
            onPress={() => {
              remember();
              router.navigate({ pathname: '/products', params: { view: 'ranked', rate: id } });
            }}
            accessibilityRole="button"
          >
            <SymbolView name={{ ios: 'star', android: 'star', web: 'star' }} size={15} tintColor="#fff" />
            <Text style={[styles.btnText, { color: '#fff' }]}>{mine ? 'Re-rate' : 'Rate it'}</Text>
          </PressableScale>
          <PressableScale
            style={styles.btn}
            onPress={() => {
              if (!using) remember();
              setOpened(id!, using ? null : today());
            }}
            accessibilityRole="button"
          >
            <SymbolView
              name={using ? { ios: 'checkmark', android: 'check', web: 'check' } : { ios: 'plus', android: 'add', web: 'add' }}
              size={15}
              tintColor={colors.ink}
            />
            <Text style={styles.btnText}>{using ? 'Using' : 'I use this'}</Text>
          </PressableScale>
        </View>

        {fromCatalog && (
          <>
            <Text style={styles.section}>Who it’s for</Text>
            <View style={styles.keys}>
              {keysFor(fromCatalog).map((k) => (
                <View key={k.label} style={styles.key}>
                  <View style={styles.keyIcon}>
                    <SymbolView name={k.icon} size={17} tintColor={colors.rose} />
                  </View>
                  <Text style={styles.keyText}>{k.label}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {buyLink ? (
          <PressableScale style={[styles.btn, { marginTop: 10, flex: 0 }]} onPress={() => openProductLink(buyLink)} accessibilityRole="link">
            <SymbolView name={{ ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' }} size={15} tintColor={colors.ink} />
            <Text style={styles.btnText}>{/amazon\./i.test(buyLink) ? 'Buy on Amazon' : 'Where to buy'}</Text>
          </PressableScale>
        ) : null}

        <Text style={styles.section}>Ingredients</Text>
        {ingredients ? (
          <View style={styles.card}>
            <Text style={styles.ingredients}>{ingredients}</Text>
            {full ? (
              <Text style={styles.muted} onPress={full.sourceUrl ? () => openProductLink(full.sourceUrl!) : undefined}>
                From Open Beauty Facts. Check the packaging if you have allergies.
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.muted}>
              We haven’t verified this product’s ingredient list yet. Check the packaging or the brand’s site, especially if you have
              allergies.
            </Text>
          </View>
        )}

        <Text style={styles.section}>What people think</Text>
        <View style={styles.card}>
          {summary && summary.total > 0 ? (
            <>
              <Text style={styles.big}>
                {Math.round((summary.loves / summary.total) * 100)}% <Text style={styles.bigSub}>loved it</Text>
              </Text>
              <View style={styles.bar3}>
                <View style={[styles.seg, { flex: summary.loves, backgroundColor: colors.rose }]} />
                <View style={[styles.seg, { flex: summary.oks, backgroundColor: colors.chart }]} />
                <View style={[styles.seg, { flex: summary.nopes, backgroundColor: colors.line }]} />
              </View>
              <Text style={styles.muted}>
                {summary.loves} loved · {summary.oks} fine · {summary.nopes} not for them · {summary.total} rating{summary.total === 1 ? '' : 's'}
              </Text>
            </>
          ) : (
            <Text style={styles.muted}>No ratings yet. Be the first to rate it.</Text>
          )}
        </View>

        {/* Anyone signed in can comment on a product: same comments, reporting and blocking as posts. */}
        <PostComments postId={productCommentsId(id)} flush />
      </ScrollView>
      {/* The back button stays pinned to the top while the page scrolls under it. */}
      <View style={[styles.pinned, { top: (Platform.OS === 'ios' ? insets.top : 0) + 6 }]}>
        <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={close} accessibilityLabel="Back" />
      </View>
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  body: { paddingHorizontal: 20, paddingBottom: 60 },
  bar: { paddingTop: 6, paddingBottom: 6 },
  barSpace: { width: 44, height: 44 },
  pinned: { position: 'absolute', left: 20 },
  photo: { width: '70%', height: '85%' },
  art: { aspectRatio: 1.25, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  brand: { fontSize: 14, color: colors.muted, marginTop: 20 },
  name: { fontSize: 26, fontWeight: '400', color: colors.ink, letterSpacing: -0.5, marginTop: 2 },
  cat: { fontSize: 13, color: colors.muted, marginTop: 4 },
  blurb: { fontSize: 15, color: colors.ink, lineHeight: 22, marginTop: 12 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  btn: {
    flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 14,
    borderRadius: 999, borderWidth: 1, borderColor: colors.line,
  },
  btnDark: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  btnText: { fontSize: 15, fontWeight: '500', color: colors.ink },
  section: { fontSize: 17, color: colors.ink, marginTop: 28, marginBottom: 12 },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  key: {
    flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.line,
    paddingLeft: 5, paddingRight: 12, paddingVertical: 5,
  },
  keyIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 13, color: colors.ink },
  card: { borderRadius: radius, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
  ingredients: { fontSize: 13, color: colors.ink, lineHeight: 20 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  big: { fontSize: 28, fontWeight: '300', color: colors.ink },
  bigSub: { fontSize: 15, color: colors.muted },
  bar3: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', gap: 2 },
  seg: { height: '100%' },
}));
