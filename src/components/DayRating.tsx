import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { JournalEntry } from '../useAppData';
import { createStyles, radius, useTheme } from '../theme';
import { Image } from './CachedImage';

const STAR = { ios: 'star.fill', android: 'star', web: 'star' } as const;
const STAR_OUTLINE = { ios: 'star', android: 'star_outline', web: 'star_outline' } as const;
const openEntry = (id: string) => router.push({ pathname: '/entry', params: { id } });

/** Today's photo with 1–5 stars to rate the day (how the makeup or the skin turned out). */
export function RateTodayCard({ entry, question, words }: { entry: JournalEntry; question: string; words: string[] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { saveEntry } = useApp();
  const rating = entry.rating ?? 0;
  const rate = (n: number) => saveEntry({ ...entry, rating: rating === n ? undefined : n });
  return (
    <View style={styles.card}>
      {entry.photoUri ? (
        <Pressable onPress={() => openEntry(entry.id)} accessibilityRole="imagebutton" accessibilityLabel="Today's photo">
          <Image source={{ uri: entry.photoUri }} style={styles.img} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{question}</Text>
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => rate(n)} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`} accessibilityState={{ selected: rating >= n }}>
              <SymbolView name={rating >= n ? STAR : STAR_OUTLINE} size={28} tintColor={rating >= n ? colors.rose : colors.line} />
            </Pressable>
          ))}
        </View>
        <Text style={styles.sub}>{rating ? words[rating - 1] : 'Tap a star to rate it'}</Text>
      </View>
    </View>
  );
}

/** Days with a photo, best-rated first: the top 9 in a grid, and "See all" for the rest. */
export function TopDays({ entries, title }: { entries: JournalEntry[]; title: string }) {
  const styles = useStyles();
  const [all, setAll] = useState(false);
  const ranked = entries
    .filter((e) => e.photoUri)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.date.localeCompare(a.date));
  if (ranked.length === 0) return null;
  const shown = all ? ranked : ranked.slice(0, 9);
  return (
    <>
      <View style={styles.head}>
        <Text style={styles.section}>{title}</Text>
        {ranked.length > 9 && (
          <Pressable onPress={() => setAll((v) => !v)} hitSlop={8} accessibilityRole="button">
            <Text style={styles.link}>{all ? 'Show less' : `See all ${ranked.length}`}</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.grid}>
        {shown.map((e, i) => (
          <Pressable key={e.id} style={styles.cell} onPress={() => openEntry(e.id)} accessibilityRole="button" accessibilityLabel={`Number ${i + 1}${e.rating ? `, ${e.rating} stars` : ''}`}>
            <Image source={{ uri: e.photoUri }} style={styles.cellImg} />
            <View style={[styles.rank, i < 3 && styles.rankTop]}>
              <Text style={styles.rankText}>{i + 1}</Text>
            </View>
            {e.rating ? <StarBadge n={e.rating} /> : null}
          </Pressable>
        ))}
      </View>
    </>
  );
}

/** A small "★ 4" badge over a photo. */
export function StarBadge({ n }: { n: number }) {
  const styles = useStyles();
  return (
    <View style={styles.badge}>
      <SymbolView name={STAR} size={10} tintColor="#fff" />
      <Text style={styles.badgeText}>{n}</Text>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, marginBottom: 16, borderRadius: radius + 6,
    borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  img: { width: 76, height: 96, borderRadius: radius, backgroundColor: colors.fill },
  title: { fontSize: 16, fontWeight: '500', color: colors.ink },
  stars: { flexDirection: 'row', gap: 6, marginTop: 10 },
  sub: { fontSize: 13, color: colors.muted, marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 26, marginBottom: 12 },
  section: { fontSize: 17, fontWeight: '500', color: colors.ink },
  link: { fontSize: 14, fontWeight: '600', color: colors.rose },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3, marginBottom: 8 },
  cell: { width: '33.333%', padding: 3 },
  cellImg: { width: '100%', aspectRatio: 4 / 5, borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.fill },
  rank: {
    position: 'absolute', bottom: 9, left: 9, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)',
  },
  rankTop: { backgroundColor: colors.rose },
  rankText: { color: '#fff', fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  badge: {
    position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7,
    paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.5)',
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '600' },
}));
