import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, Heatmap, Leaderboard, Trophies, WeekStats, WeeklyBars } from '../components/ProfileCards';
import { MEMBERS } from '../data/leaderboard';
import { Profile, TIER_LABEL } from '../data/products';
import { addDays, today } from '../dates';
import {
  currentStreak, last28, loggedDays, longestStreak, photoDays, trophies, weekStart, weekSummary, weeklyLogged,
} from '../stats';
import { colors, radius } from '../theme';
import { JournalEntry, Rating } from '../useAppData';
import { CONCERN_LABEL, SKILL_LABEL, SKIN_LABEL } from './ProductsScreen';

type Props = {
  profile: Profile;
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  onEdit: () => void;
  onUndertone: () => void;
  onOpenEntry: (entry: JournalEntry) => void;
  onOpenDiary: () => void;
  onSignOut?: () => void;
};

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function ProfileScreen({ profile, entries, ratings, onEdit, onUndertone, onOpenEntry, onOpenDiary, onSignOut }: Props) {
  const handle = profile.email.split('@')[0];
  const photos = entries.filter((e) => e.photoUri && !e.lookId);
  const streak = currentStreak(entries);
  const best = longestStreak(entries);

  const thisWeek = weekStart(today());
  const now = weekSummary(entries, thisWeek);
  const prev = weekSummary(entries, addDays(thisWeek, -7));

  const monthPrefix = today().slice(0, 7);
  const daysThisMonth = [...loggedDays(entries)].filter((d) => d.startsWith(monthPrefix)).length;
  const me = { user: handle, avatar: colors.ink, streak, days: daysThisMonth };

  const awards = trophies(entries, ratings);
  const earned = awards.filter((t) => t.earned).length;

  const tiles = [
    { label: 'Skin type', value: SKIN_LABEL[profile.skinType].replace(' skin', '') },
    { label: 'Undertone', value: cap(profile.undertone) },
    { label: 'Coverage', value: cap(profile.coverage) },
    { label: 'Budget', value: TIER_LABEL[profile.budget] },
  ];

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{handle[0]?.toUpperCase() ?? 'B'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.handle}>{handle}</Text>
          <Text style={styles.summary} numberOfLines={1}>
            {SKIN_LABEL[profile.skinType]} · {cap(profile.undertone)} · {SKILL_LABEL[profile.skill]}
          </Text>
        </View>
        <Pressable style={styles.editBtn} onPress={onEdit} hitSlop={6}>
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      </View>

      <View style={styles.headStats}>
        <HeadStat value={streak} label="Streak" accent />
        <HeadStat value={best} label="Best streak" />
        <HeadStat value={photoDays(entries).size} label="Photos" />
        <HeadStat value={earned} label="Trophies" />
      </View>

      <Card title="This week" right={<Text style={styles.meta}>vs last week</Text>}>
        <WeekStats
          items={[
            { label: 'Days logged', value: now.days, prev: prev.days },
            { label: 'Photos', value: now.photos, prev: prev.photos },
            { label: 'Products', value: now.products, prev: prev.products },
          ]}
        />
      </Card>

      <Card title="Consistency" right={<Text style={styles.meta}>last 12 weeks</Text>}>
        <WeeklyBars weeks={weeklyLogged(entries, 12)} />
      </Card>

      <Card title="Last 4 weeks" right={<Text style={styles.meta}>{last28(entries).filter((d) => d.logged).length}/28 days</Text>}>
        <Heatmap days={last28(entries)} />
      </Card>

      <Card title="Leaderboard" right={<Text style={styles.meta}>sample community</Text>}>
        <Leaderboard members={MEMBERS} me={me} />
      </Card>

      <Card title="Trophies" right={<Text style={styles.meta}>{earned}/{awards.length}</Text>}>
        <Trophies items={awards} />
      </Card>

      <Card
        title="Skin diary"
        right={
          <Pressable onPress={onOpenDiary} hitSlop={10}>
            <Text style={styles.link}>See all</Text>
          </Pressable>
        }
      >
        {photos.length > 0 ? (
          <View style={styles.grid}>
            {photos.slice(0, 6).map((e) => (
              <Pressable key={e.id} style={styles.gridCell} onPress={() => onOpenEntry(e)}>
                <Image source={{ uri: e.photoUri }} style={styles.gridImg} />
              </Pressable>
            ))}
          </View>
        ) : (
          <Pressable onPress={onOpenDiary}>
            <Text style={styles.empty}>No photos yet. Take today’s photo to start your streak.</Text>
          </Pressable>
        )}
      </Card>

      <Card
        title="Your skin"
        right={
          <Pressable onPress={onEdit} hitSlop={10}>
            <Text style={styles.link}>Edit</Text>
          </Pressable>
        }
      >
        <View style={styles.tiles}>
          {tiles.map((t) => (
            <View key={t.label} style={styles.tile}>
              <Text style={styles.tileLabel}>{t.label}</Text>
              <Text style={styles.tileValue}>{t.value}</Text>
            </View>
          ))}
        </View>
        {profile.concerns.length > 0 && (
          <View style={styles.chips}>
            {profile.concerns.map((c) => (
              <View key={c} style={styles.chip}>
                <Text style={styles.chipText}>{CONCERN_LABEL[c]}</Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <View style={styles.list}>
        <Row label="Retake undertone quiz" onPress={onUndertone} />
        <Row label="Redo skin questions" onPress={onEdit} last />
      </View>

      {onSignOut && (
        <View style={styles.list}>
          <Row label="Sign out" onPress={onSignOut} last />
        </View>
      )}
    </ScrollView>
  );
}

function HeadStat({ value, label, accent }: { value: number; label: string; accent?: boolean }) {
  return (
    <View style={styles.headStat}>
      <Text style={[styles.headStatValue, accent && { color: colors.rose }]}>{value}</Text>
      <Text style={styles.headStatLabel}>{label}</Text>
    </View>
  );
}

function Row({ label, onPress, last }: { label: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable style={[styles.row, !last && styles.rowLine]} onPress={onPress}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: 8, paddingBottom: 40 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, marginBottom: 18 },
  avatar: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.ink,
    alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.rose,
  },
  avatarText: { color: '#fff', fontSize: 26, fontWeight: '800' },
  handle: { fontSize: 22, fontWeight: '800', color: colors.ink },
  summary: { fontSize: 13, color: colors.muted, marginTop: 2, fontWeight: '600' },
  editBtn: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  editText: { fontWeight: '700', color: colors.ink, fontSize: 13 },

  headStats: {
    flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, backgroundColor: colors.card,
    borderRadius: radius, borderWidth: 1, borderColor: colors.line, paddingVertical: 14,
  },
  headStat: { flex: 1, alignItems: 'center' },
  headStatValue: { fontSize: 22, fontWeight: '800', color: colors.ink },
  headStatLabel: { fontSize: 11, color: colors.muted, fontWeight: '600', marginTop: 2 },

  meta: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  link: { color: colors.rose, fontSize: 13, fontWeight: '700' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -2 },
  gridCell: { width: '33.333%', padding: 2 },
  gridImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: 8, backgroundColor: colors.line },
  empty: { fontSize: 14, color: colors.muted, lineHeight: 20 },

  tiles: { flexDirection: 'row', flexWrap: 'wrap', margin: -4 },
  tile: { width: '50%', padding: 4 },
  tileLabel: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  tileValue: { fontSize: 18, color: colors.ink, fontWeight: '800', marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  chip: { backgroundColor: colors.roseSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { color: colors.rose, fontWeight: '700', fontSize: 13 },

  list: {
    marginHorizontal: 16, marginTop: 4, backgroundColor: colors.card, borderRadius: radius,
    borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  chevron: { fontSize: 22, color: colors.muted },
});
