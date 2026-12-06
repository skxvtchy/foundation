import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Profile } from '../data/products';
import { formatDate } from '../dates';
import { recommend } from '../recommend';
import { colors, radius } from '../theme';
import { JournalEntry, Rating, productUsage } from '../useAppData';

type Props = {
  profile: Profile;
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  onOpen: (screen: 'tryon' | 'products' | 'journal' | 'myproducts' | 'undertone') => void;
  onNewEntry: () => void;
};

export function HomeScreen({ profile, entries, ratings, onOpen, onNewEntry }: Props) {
  const foundationPick = recommend(profile, 'foundation')?.pick.product;
  const lastEntry = entries[0];
  const latestPhoto = entries.find((e) => e.photoUri)?.photoUri;
  const triedCount = new Set([...Object.keys(productUsage(entries)), ...Object.keys(ratings)]).size;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>FOUNDATION</Text>
      <Text style={styles.title}>Find your look.</Text>

      {/* Hero: AI try-on */}
      <Pressable style={styles.hero} onPress={() => onOpen('tryon')}>
        <Text style={styles.heroEmoji}>🪄</Text>
        <Text style={styles.heroTitle}>Try on makeup looks</Text>
        <Text style={styles.heroSub}>
          Upload a selfie and see yourself in soft glam, a red lip, smoky eyes and more, made with Higgsfield AI.
        </Text>
        <View style={styles.heroBtn}>
          <Text style={styles.heroBtnText}>Start try-on →</Text>
        </View>
      </Pressable>

      {/* Journal */}
      <Pressable style={styles.card} onPress={() => onOpen('journal')}>
        {latestPhoto ? (
          <Image source={{ uri: latestPhoto }} style={styles.cardThumb} />
        ) : (
          <View style={[styles.cardThumb, styles.thumbEmpty]}>
            <Text style={{ fontSize: 26 }}>📸</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Progress journal</Text>
          <Text style={styles.cardSub}>
            {lastEntry
              ? `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} · last ${formatDate(lastEntry.date).toLowerCase()}`
              : 'Log dated photos to see how you improve.'}
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
      <Pressable style={styles.quickAdd} onPress={onNewEntry}>
        <Text style={styles.quickAddText}>+ Log today’s makeup</Text>
      </Pressable>

      {/* Products */}
      <View style={styles.grid}>
        <Pressable style={[styles.tile, { backgroundColor: colors.card }]} onPress={() => onOpen('products')}>
          <Text style={styles.tileEmoji}>🛍️</Text>
          <Text style={styles.cardTitle}>My kit</Text>
          <Text style={styles.cardSub} numberOfLines={3}>
            {foundationPick ? `14 picks, starting with ${foundationPick.brand} ${foundationPick.name}` : '14 picks for your skin'}
          </Text>
        </Pressable>
        <Pressable style={[styles.tile, { backgroundColor: colors.goodSoft }]} onPress={() => onOpen('myproducts')}>
          <Text style={styles.tileEmoji}>✅</Text>
          <Text style={styles.cardTitle}>Tried products</Text>
          <Text style={styles.cardSub} numberOfLines={3}>
            {triedCount > 0 ? `${triedCount} tried. Rate what you love.` : 'Track what you’ve tried and loved.'}
          </Text>
        </Pressable>
      </View>

      <Pressable style={[styles.card, { backgroundColor: colors.peach, borderColor: colors.peach }]} onPress={() => onOpen('undertone')}>
        <Text style={{ fontSize: 26 }}>🔍</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Undertone quiz</Text>
          <Text style={styles.cardSub}>Currently: {profile.undertone}. Retake it to refine your shades.</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48 },
  kicker: { color: colors.rose, fontWeight: '700', letterSpacing: 2, fontSize: 12 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink, marginTop: 6, marginBottom: 18 },
  hero: { backgroundColor: colors.rose, borderRadius: radius + 4, padding: 20, marginBottom: 14 },
  heroEmoji: { fontSize: 34 },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 6 },
  heroSub: { color: '#FFE4EC', fontSize: 15, lineHeight: 21, marginTop: 6 },
  heroBtn: { backgroundColor: '#fff', borderRadius: 12, padding: 13, alignItems: 'center', marginTop: 14 },
  heroBtnText: { color: colors.rose, fontWeight: '800', fontSize: 15 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius,
    padding: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 12,
  },
  cardThumb: { width: 54, height: 72, borderRadius: 10, backgroundColor: colors.line },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.roseSoft },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  cardSub: { fontSize: 13, color: colors.muted, marginTop: 3, lineHeight: 18 },
  chevron: { fontSize: 26, color: colors.muted },
  quickAdd: {
    borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.rose, padding: 12,
    alignItems: 'center', marginTop: -2, marginBottom: 14,
  },
  quickAddText: { color: colors.rose, fontWeight: '700' },
  grid: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  tile: { flex: 1, borderRadius: radius, padding: 14, borderWidth: 1, borderColor: colors.line, minHeight: 140 },
  tileEmoji: { fontSize: 26, marginBottom: 8 },
});
