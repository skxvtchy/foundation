import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ProductThumb } from '../components/ProductThumb';
import { CustomProduct, findProduct } from '../data/products';
import { PostKind, useSocial } from '../SocialContext';
import { colors, radius } from '../theme';
import { JournalEntry } from '../useAppData';

type Props = { entry: JournalEntry; customProducts: CustomProduct[]; onDone: () => void };

const KINDS: { id: PostKind; label: string }[] = [
  { id: 'skincare', label: '🧴 Skincare' },
  { id: 'makeup', label: '💄 Makeup' },
];
const SCORES = [5, 6, 7, 8, 9, 10];

/** Shown after you log a day: share it to the feed as a skincare routine or makeup look. */
export function ShareScreen({ entry, customProducts, onDone }: Props) {
  const { me, createPost } = useSocial();
  const [kind, setKind] = useState<PostKind>(entry.lookId ? 'makeup' : 'skincare');
  const [score, setScore] = useState<number | null>(null);
  const [caption, setCaption] = useState(entry.note);
  const [posting, setPosting] = useState(false);
  const products = entry.productIds.map((id) => ({ id, p: findProduct(id, customProducts) })).filter((x) => !!x.p);

  const post = async () => {
    setPosting(true);
    try {
      await createPost({ kind, caption, productIds: entry.productIds, score, photoUri: entry.photoUri });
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
        <Text style={styles.saved}>✓ Saved to your Skincare History</Text>

        <View style={styles.media}>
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
        </View>

        <Text style={styles.label}>What is it?</Text>
        <View style={styles.row}>
          {KINDS.map((k) => (
            <Pressable key={k.id} onPress={() => setKind(k.id)} style={[styles.pill, kind === k.id && styles.pillOn]} accessibilityRole="button" accessibilityState={{ selected: kind === k.id }}>
              <Text style={[styles.pillText, kind === k.id && styles.pillTextOn]}>{k.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Rate it</Text>
        <View style={styles.row}>
          {SCORES.map((n) => (
            <Pressable key={n} onPress={() => setScore(score === n ? null : n)} style={[styles.score, score === n && styles.pillOn]} accessibilityRole="button" accessibilityLabel={`${n} out of 10`}>
              <Text style={[styles.pillText, score === n && styles.pillTextOn]}>{n}</Text>
            </Pressable>
          ))}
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

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  side: { width: 80 },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  skip: { fontSize: 16, color: colors.muted },
  post: { fontSize: 17, color: colors.rose, fontWeight: '800', textAlign: 'right' },
  body: { padding: 20, paddingBottom: 48 },
  saved: { color: colors.good, fontWeight: '700', fontSize: 14, marginBottom: 16 },
  media: { flexDirection: 'row', gap: 14 },
  photo: { width: 120, height: 150, borderRadius: 12, backgroundColor: colors.line },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  noPhotoText: { color: colors.muted, fontSize: 13 },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  productName: { flex: 1, fontSize: 13, color: colors.ink, fontWeight: '600' },
  muted: { color: colors.muted, fontSize: 13 },
  label: { fontSize: 13, color: colors.muted, fontWeight: '700', marginTop: 22, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  score: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  pillOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  pillText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  pillTextOn: { color: '#fff' },
  input: {
    minHeight: 90, borderRadius: radius, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
    padding: 14, fontSize: 15, color: colors.ink, textAlignVertical: 'top',
  },
  note: { fontSize: 13, color: colors.muted, marginTop: 16, lineHeight: 18 },
});
