import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { FadeIn } from '../components/Motion';
import { ProductThumb } from '../components/ProductThumb';
import { CustomProduct, findProduct } from '../data/products';
import { PostKind, useSocial } from '../SocialContext';
import { radius, createStyles, useTheme } from '../theme';
import { JournalEntry } from '../useAppData';

type Props = { entry: JournalEntry; customProducts: CustomProduct[]; onDone: () => void };

const KINDS: { id: PostKind; label: string; icon: SymbolViewProps['name'] }[] = [
  { id: 'skincare', label: 'Skincare', icon: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' } },
  { id: 'makeup', label: 'Makeup', icon: { ios: 'paintbrush.pointed.fill', android: 'brush', web: 'brush' } },
];

/** Shown after you log a day: share it to the feed as a skincare routine or makeup look. */
export function ShareScreen({ entry, customProducts, onDone }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, createPost } = useSocial();
  const [kind, setKind] = useState<PostKind>(entry.lookId ? 'makeup' : 'skincare');
  const [caption, setCaption] = useState(entry.note);
  const [posting, setPosting] = useState(false);
  const products = entry.productIds.map((id) => ({ id, p: findProduct(id, customProducts) })).filter((x) => !!x.p);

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
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Pressable onPress={onDone} hitSlop={8} style={styles.side} accessibilityRole="button">
          <Text style={styles.skip}>Not now</Text>
        </Pressable>
        <Text style={styles.title}>Share your day</Text>
        <Pressable onPress={post} disabled={!me || posting} hitSlop={8} style={styles.side} accessibilityRole="button">
          {posting ? <ActivityIndicator color={colors.rose} /> : <Text style={[styles.post, !me && { opacity: 0.35 }]}>Post</Text>}
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <FadeIn style={styles.saved}>
          <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={16} tintColor={colors.good} fallback={null} />
          <Text style={styles.savedText}>Saved to your Skincare History</Text>
        </FadeIn>

        <FadeIn delay={60} style={styles.media}>
          {entry.photoUri ? (
            <Image source={{ uri: entry.photoUri }} style={styles.photo} />
          ) : (
            <View style={[styles.photo, styles.noPhoto]}>
              <Text style={styles.noPhotoText}>No photo</Text>
            </View>
          )}
          <View style={{ flex: 1, gap: 8 }}>
            {products.slice(0, 5).map(({ id, p }) => (
              <View key={id} style={styles.productRow}>
                <ProductThumb category={p!.category} size={28} />
                <Text style={styles.productName} numberOfLines={2}>
                  {p!.brand} {p!.name}
                </Text>
              </View>
            ))}
            {products.length === 0 && <Text style={styles.muted}>No products logged.</Text>}
          </View>
        </FadeIn>

        <Text style={styles.label}>What is it?</Text>
        <View style={styles.row}>
          {KINDS.map((k) => {
            const on = kind === k.id;
            return (
              <Pressable key={k.id} onPress={() => setKind(k.id)} style={[styles.pill, on && styles.pillOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                <SymbolView name={k.icon} size={15} tintColor={on ? '#fff' : colors.rose} fallback={null} />
                <Text style={[styles.pillText, on && styles.pillTextOn]}>{k.label}</Text>
              </Pressable>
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
        />

        {!me && <Text style={styles.note}>Sign in to the community to share posts. Your day is still saved.</Text>}
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  side: { width: 80 },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  skip: { fontSize: 16, color: colors.muted },
  post: { fontSize: 17, color: colors.rose, fontWeight: '800', textAlign: 'right' },
  body: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48 },
  saved: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.goodSoft,
    borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, marginBottom: 18,
  },
  savedText: { color: colors.good, fontWeight: '700', fontSize: 14 },
  media: { flexDirection: 'row', gap: 14 },
  photo: { width: 120, height: 150, borderRadius: 14, borderCurve: 'continuous', backgroundColor: colors.line },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  noPhotoText: { color: colors.muted, fontSize: 13 },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  productName: { flex: 1, fontSize: 13, color: colors.ink, fontWeight: '600' },
  muted: { color: colors.muted, fontSize: 13 },
  label: { fontSize: 13, color: colors.muted, fontWeight: '700', marginTop: 22, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  pillOn: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  pillText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  pillTextOn: { color: '#fff' },
  input: {
    minHeight: 90, borderRadius: radius, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
    padding: 14, fontSize: 15, color: colors.ink, textAlignVertical: 'top',
  },
  note: { fontSize: 13, color: colors.muted, marginTop: 16, lineHeight: 18 },
}));
