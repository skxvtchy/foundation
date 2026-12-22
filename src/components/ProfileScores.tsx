import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { loadColorScans, SEASONS } from '../colorSeason';
import { formatDate, toKey } from '../dates';
import { kindOf } from '../entryKind';
import { GLOW_UP_ID, useGlamHistory } from '../glamHistory';
import { loadScans } from '../potential';
import { createStyles, useTheme } from '../theme';
import { JournalEntry } from '../useAppData';
import { Image } from './CachedImage';
import { FadeIn, PressableScale } from './Motion';
import { cardRadius, SectionHeader } from './ProfileCards';

const byRating = (a: JournalEntry, b: JournalEntry) => (b.rating ?? 0) - (a.rating ?? 0) || b.date.localeCompare(a.date);

/** Your scores out of 100 (skincare routine, makeup, natural), then your best look, best skin day and colors. Only you see these. */
export function ProfileScores({ entries, routine }: { entries: JournalEntry[]; routine: number }) {
  const styles = useStyles();
  const { customProducts } = useApp();
  const { items: glam } = useGlamHistory();
  // The latest Natural and Color results; undefined while they load, null when there are none.
  const [natural, setNatural] = useState<number | null>();
  const [season, setSeason] = useState<keyof typeof SEASONS | null>();
  useEffect(() => {
    let live = true;
    loadScans().then((s) => live && setNatural(s[0]?.overall ?? null));
    loadColorScans().then((s) => live && setSeason(s[0]?.season ?? null));
    return () => {
      live = false;
    };
  }, []);

  const makeupDays = entries.filter((e) => kindOf(e, customProducts) === 'makeup');
  const rated = makeupDays.filter((e) => e.rating);
  // Makeup score: the average of your own stars, out of 100 like the others.
  const makeup = rated.length ? Math.round((rated.reduce((n, e) => n + e.rating!, 0) / rated.length) * 20) : null;

  // Best look: your top-rated makeup day with a photo, or the newest look you made in Glam.
  const topDay = makeupDays.filter((e) => e.photoUri).sort(byRating)[0];
  const topGlam = topDay?.rating ? undefined : glam?.find((g) => g.lookId !== GLOW_UP_ID && g.photos.length > 0);
  const look = topGlam
    ? { uri: topGlam.photos.at(-1)!, title: topGlam.lookName, date: toKey(new Date(topGlam.createdAt)), rating: 0, open: () => router.push('/tryon') }
    : topDay && { uri: topDay.photoUri!, title: 'Best look', date: topDay.date, rating: topDay.rating ?? 0, open: () => openEntry(topDay.id) };
  const skinDay = entries.filter((e) => e.photoUri && e.rating && kindOf(e, customProducts) === 'skincare').sort(byRating)[0];

  return (
    <>
      <SectionHeader title="Your scores" />
      <View style={styles.scores}>
        <Score label="Skincare" value={entries.length ? routine : null} hint="Log a day" onPress={() => router.push('/')} />
        <Score label="Makeup" value={makeup} hint="Rate a look" onPress={() => (topDay ? openEntry(topDay.id) : router.push('/'))} />
        <Score label="Natural" value={natural ?? null} hint={natural === undefined ? ' ' : 'Do a scan'} onPress={() => router.push('/tryon')} />
      </View>

      <SectionHeader title="Your best" />
      <FadeIn style={styles.best}>
        <Photo short={!look && !skinDay} uri={look?.uri} label={look?.title ?? 'Best look'} note={look ? formatDate(look.date) : 'Save a makeup look'} rating={look?.rating} onPress={look?.open ?? (() => router.push('/tryon'))} />
        <Photo short={!look && !skinDay} uri={skinDay?.photoUri} label="Best skin day" note={skinDay ? formatDate(skinDay.date) : 'Rate a skincare day'} rating={skinDay?.rating} onPress={() => (skinDay ? openEntry(skinDay.id) : router.push('/'))} />
      </FadeIn>

      {season && (
        <PressableScale style={styles.season} scaleTo={0.98} onPress={() => router.push('/tryon')} accessibilityRole="button">
          <View style={{ flex: 1 }}>
            <Text style={styles.seasonLabel}>Your colors</Text>
            <Text style={styles.seasonName}>{SEASONS[season].name}</Text>
          </View>
          <View style={styles.swatches}>
            {SEASONS[season].best.slice(0, 5).map(([hex], i) => (
              <View key={hex} style={[styles.swatch, { backgroundColor: hex }, i > 0 && { marginLeft: -8 }]} />
            ))}
          </View>
        </PressableScale>
      )}
    </>
  );
}

const openEntry = (id: string) => router.push({ pathname: '/entry', params: { id } });

function Score({ label, value, hint, onPress }: { label: string; value: number | null; hint: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <PressableScale style={styles.score} onPress={onPress} accessibilityRole="button" accessibilityLabel={value === null ? `${label} score: ${hint}` : `${label} score ${value} out of 100`}>
      <Text style={styles.scoreLabel}>{label}</Text>
      <Text style={[styles.scoreNum, value === null && styles.scoreNone]}>{value ?? '–'}</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${value ?? 0}%` }]} />
      </View>
      <Text style={styles.scoreHint}>{value === null ? hint : 'out of 100'}</Text>
    </PressableScale>
  );
}

/** `short`: a lower card, while there are no photos at all. */
function Photo({ uri, label, note, rating, short, onPress }: { uri?: string; short: boolean; label: string; note: string; rating?: number; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.85 }]} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${note}`}>
      {uri ? (
        <Image source={{ uri }} style={styles.photo} />
      ) : (
        <View style={[styles.photo, styles.photoEmpty, short && { aspectRatio: 3 / 2 }]}>
          <SymbolView name={{ ios: 'photo.fill', android: 'image', web: 'image' }} size={28} tintColor={colors.rose} fallback={null} />
        </View>
      )}
      {rating ? (
        <View style={styles.badge}>
          <SymbolView name={{ ios: 'star.fill', android: 'star', web: 'star' }} size={11} tintColor="#fff" fallback={null} />
          <Text style={styles.badgeText}>{rating}</Text>
        </View>
      ) : null}
      <Text style={styles.photoLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.photoNote} numberOfLines={1}>{note}</Text>
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  scores: { flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  score: {
    flex: 1, padding: 14, backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line,
  },
  scoreLabel: { fontSize: 13, color: colors.muted },
  scoreNum: { fontSize: 32, fontWeight: '500', letterSpacing: -1, color: colors.ink, fontVariant: ['tabular-nums'], marginTop: 4 },
  scoreNone: { color: colors.tertiary },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.fill, marginTop: 8, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.rose },
  scoreHint: { fontSize: 11, color: colors.muted, marginTop: 8 },
  best: { flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  photo: { width: '100%', aspectRatio: 4 / 5, borderRadius: cardRadius, borderCurve: 'continuous', backgroundColor: colors.fill },
  photoEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.roseTint, borderWidth: 1, borderColor: colors.roseSoft },
  badge: {
    position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4,
  },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  photoLabel: { fontSize: 15, fontWeight: '500', color: colors.ink, marginTop: 8 },
  photoNote: { fontSize: 13, color: colors.muted, marginTop: 2 },
  season: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 14, padding: 16, backgroundColor: colors.card,
    borderRadius: cardRadius, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line,
  },
  seasonLabel: { fontSize: 13, color: colors.muted },
  seasonName: { fontSize: 18, fontWeight: '500', color: colors.ink, marginTop: 2 },
  swatches: { flexDirection: 'row' },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.card },
}));
