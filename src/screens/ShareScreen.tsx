import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { GlassIconButton } from '../components/GlassIconButton';
import { Image } from '../components/CachedImage';
import { ComponentRef, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { FadeIn, PressableScale } from '../components/Motion';
import { ProductThumb } from '../components/ProductThumb';
import { CustomProduct, findProduct } from '../data/products';
import { PostKind, useSocial } from '../SocialContext';
import { radius, createStyles, useTheme } from '../theme';
import { JournalEntry } from '../useAppData';

type Props = { entry: JournalEntry; customProducts: CustomProduct[]; onDone: () => void };

const KINDS: { id: PostKind; label: string; sub: string; icon: SymbolViewProps['name'] }[] = [
  { id: 'skincare', label: 'Skincare', sub: 'Your routine', icon: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' } },
  { id: 'makeup', label: 'Makeup', sub: 'Your look', icon: { ios: 'paintbrush.pointed.fill', android: 'brush', web: 'brush' } },
];
const PREVIEW = 4;

/** Shown after you log a day: share it to the feed as a skincare routine or makeup look. */
export function ShareScreen({ entry, customProducts, onDone }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, createPost } = useSocial();
  const [kind, setKind] = useState<PostKind>(entry.lookId ? 'makeup' : 'skincare');
  const [caption, setCaption] = useState(entry.note);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [posting, setPosting] = useState(false);
  const [allProducts, setAllProducts] = useState(false);
  const products = entry.productIds.map((id) => ({ id, p: findProduct(id, customProducts) })).filter((x) => !!x.p);
  const shown = allProducts ? products : products.slice(0, PREVIEW);

  const post = async () => {
    setPosting(true);
    try {
      await createPost({ kind, caption, productIds: entry.productIds, score: null, photoUri: entry.photoUri });
      onDone();
    } catch (e) {
      Alert.alert('Couldn’t post', e instanceof Error ? e.message : String(e));
    } finally {
      setPosting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={40} onPress={onDone} accessibilityLabel="Back" />
        <FadeIn style={styles.saved}>
          <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={14} tintColor={colors.good} fallback={null} />
          <Text style={styles.savedText}>Saved to your history</Text>
        </FadeIn>
        <View style={styles.roundGhost} />
      </View>

      <ScrollView ref={scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Text style={styles.title}>Share your day</Text>
        <Text style={styles.sub}>Share it with your friends, or keep it just for you.</Text>

        <FadeIn delay={60} style={styles.card}>
          {entry.photoUri ? (
            <Image source={{ uri: entry.photoUri }} style={styles.photo} />
          ) : (
            <View style={[styles.photo, styles.noPhoto]}>
              <Text style={styles.noPhotoText}>No photo</Text>
            </View>
          )}
          <View style={styles.products}>
            {shown.map(({ id, p }) => (
              <View key={id} style={styles.productRow}>
                <ProductThumb category={p!.category} size={34} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.productName} numberOfLines={1}>{p!.name}</Text>
                  {!!p!.brand && <Text style={styles.productBrand} numberOfLines={1}>{p!.brand}</Text>}
                </View>
              </View>
            ))}
            {products.length > PREVIEW && (
              <Pressable onPress={() => setAllProducts((v) => !v)} hitSlop={8} style={styles.more} accessibilityRole="button">
                <Text style={styles.moreText}>{allProducts ? 'Show less' : `+${products.length - PREVIEW} more`}</Text>
              </Pressable>
            )}
            {products.length === 0 && <Text style={styles.muted}>No products logged.</Text>}
          </View>
        </FadeIn>

        <Text style={styles.label}>What is it?</Text>
        <View style={styles.kinds}>
          {KINDS.map((k) => {
            const on = kind === k.id;
            return (
              <PressableScale
                key={k.id}
                onPress={() => setKind(k.id)}
                style={[styles.kind, on && styles.kindOn]}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <View style={[styles.kindIcon, on && { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                  <SymbolView name={k.icon} size={20} tintColor={on ? '#fff' : colors.rose} fallback={null} />
                </View>
                <Text style={[styles.kindLabel, on && { color: '#fff' }]}>{k.label}</Text>
                <Text style={[styles.kindSub, on && { color: 'rgba(255,255,255,0.7)' }]}>{k.sub}</Text>
                {on && (
                  <View style={styles.kindCheck}>
                    <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={11} weight="bold" tintColor={colors.ink} />
                  </View>
                )}
              </PressableScale>
            );
          })}
        </View>

        <Text style={styles.label}>Caption</Text>
        <TextInput
          value={caption}
          onChangeText={setCaption}
          placeholder="How did it go?"
          placeholderTextColor={colors.tertiary}
          multiline
          maxLength={500}
          style={styles.input}
          // The buttons sit just above the keyboard: once it is up, scroll so the caption clears them.
          onFocus={() => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 250)}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        />

        {!me && <Text style={styles.note}>Sign in to the community to share posts. Your day is still saved.</Text>}
      </ScrollView>

      {/* Same big buttons as the entry page: keep it private, or post it. */}
      <View style={styles.footer} pointerEvents="box-none">
        <PressableScale onPress={onDone} style={styles.notNow} accessibilityRole="button">
          <Text style={styles.notNowText}>Not now</Text>
        </PressableScale>
        <PressableScale onPress={post} disabled={!me || posting} style={[styles.postBtn, (!me || posting) && { opacity: 0.5 }]} accessibilityRole="button">
          {posting ? <ActivityIndicator color="#fff" /> : <Text style={styles.postText}>Share</Text>}
        </PressableScale>
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = createStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  roundGhost: { width: 38, height: 38 },
  saved: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.goodSoft, borderRadius: 999,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  savedText: { color: colors.good, fontWeight: '500', fontSize: 13 },
  body: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 140 },
  title: { fontSize: 28, fontWeight: '400', color: colors.ink, letterSpacing: -0.6 },
  sub: { fontSize: 14, color: colors.muted, marginTop: 4, marginBottom: 18 },
  card: {
    flexDirection: 'row', gap: 14, padding: 12, borderRadius: radius + 8, borderCurve: 'continuous',
    borderWidth: 1, borderColor: colors.line,
  },
  photo: { width: 120, height: 160, borderRadius: 16, borderCurve: 'continuous', backgroundColor: colors.fill },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  noPhotoText: { color: colors.muted, fontSize: 13 },
  products: { flex: 1, gap: 10, paddingVertical: 4 },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  productName: { fontSize: 14, color: colors.ink },
  productBrand: { fontSize: 12, color: colors.muted, marginTop: 1 },
  more: { alignSelf: 'flex-start', backgroundColor: colors.roseSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  moreText: { color: colors.rose, fontSize: 13, fontWeight: '500' },
  muted: { color: colors.muted, fontSize: 13 },
  label: { fontSize: 18, color: colors.ink, marginTop: 28, marginBottom: 12 },
  kinds: { flexDirection: 'row', gap: 12 },
  kind: {
    flex: 1, padding: 16, borderRadius: radius + 6, borderCurve: 'continuous', borderWidth: 1.5,
    borderColor: colors.line, backgroundColor: colors.card, gap: 4, minHeight: 120,
  },
  kindOn: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  kindIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  kindLabel: { fontSize: 17, color: colors.ink, fontWeight: '500' },
  kindSub: { fontSize: 13, color: colors.muted },
  kindCheck: {
    position: 'absolute', top: 12, right: 12, width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  input: {
    minHeight: 100, borderRadius: radius + 4, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
    padding: 14, fontSize: 15, color: colors.ink, textAlignVertical: 'top',
  },
  note: { fontSize: 13, color: colors.muted, marginTop: 16, lineHeight: 18 },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8,
    flexDirection: 'row', gap: 10,
  },
  notNow: {
    height: 58, paddingHorizontal: 24, borderRadius: 999, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  notNowText: { color: colors.ink, fontSize: 16, fontWeight: '500' },
  postBtn: {
    flex: 1, height: 58, borderRadius: 999, backgroundColor: colors.inverse, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.shadow, shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 },
  },
  postText: { color: '#fff', fontWeight: '600', fontSize: 17 },
}));
