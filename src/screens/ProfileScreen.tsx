import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GlassIconButton } from '../components/GlassIconButton';
import { InviteCard } from '../components/InviteCard';
import {
  Card, Heatmap, Leaderboard, SectionHeader, Trophies, WeekStats, WeeklyBars, cardRadius,
} from '../components/ProfileCards';
import { MEMBERS } from '../data/leaderboard';
import { Profile, TIER_LABEL } from '../data/products';
import { addDays, today } from '../dates';
import {
  currentStreak, last28, loggedDays, longestStreak, photoDays, trophies, weekStart, weekSummary, weeklyLogged,
} from '../stats';
import { colors } from '../theme';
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
  onManageSubscription?: () => void;
  onDeleteAccount?: () => void;
};

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function ProfileScreen({ profile, entries, ratings, onEdit, onUndertone, onOpenEntry, onOpenDiary, onSignOut, onManageSubscription, onDeleteAccount }: Props) {
  const handle = profile.email.split('@')[0];
  const photos = entries.filter((e) => e.photoUri && !e.lookId);
  const streak = currentStreak(entries);
  const best = longestStreak(entries);

  const thisWeek = weekStart(today());
  const now = weekSummary(entries, thisWeek);
  const prev = weekSummary(entries, addDays(thisWeek, -7));

  const monthPrefix = today().slice(0, 7);
  const daysThisMonth = [...loggedDays(entries)].filter((d) => d.startsWith(monthPrefix)).length;
  const me = { user: handle, avatar: colors.rose, streak, days: daysThisMonth };

  const awards = trophies(entries, ratings);
  const earned = awards.filter((t) => t.earned).length;
  const month = last28(entries);

  const skin = [
    { label: 'Skin type', value: SKIN_LABEL[profile.skinType].replace(' skin', '') },
    { label: 'Undertone', value: cap(profile.undertone) },
    { label: 'Coverage', value: cap(profile.coverage) },
    { label: 'Budget', value: TIER_LABEL[profile.budget] },
    ...(profile.concerns.length > 0
      ? [{ label: 'Concerns', value: profile.concerns.map((c) => CONCERN_LABEL[c]).join(', ') }]
      : []),
  ];

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <View style={styles.topBar}>
        <GlassIconButton icon={{ ios: 'gearshape', android: 'settings', web: 'settings' }} onPress={onEdit} accessibilityLabel="Edit profile" />
      </View>

      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{handle[0]?.toUpperCase() ?? 'B'}</Text>
        </View>
        <Text style={styles.handle}>{handle}</Text>
        <Text style={styles.summary} numberOfLines={1}>
          {SKIN_LABEL[profile.skinType]} · {cap(profile.undertone)} · {SKILL_LABEL[profile.skill]}
        </Text>
      </View>

      <View style={styles.headStats}>
        <HeadStat value={streak} label="Streak" accent />
        <View style={styles.vRule} />
        <HeadStat value={best} label="Best" />
        <View style={styles.vRule} />
        <HeadStat value={photoDays(entries).size} label="Photos" />
      </View>

      <Card title="This Week" right="vs last week">
        <WeekStats
          items={[
            { label: 'Days logged', value: now.days, prev: prev.days },
            { label: 'Photos', value: now.photos, prev: prev.photos },
            { label: 'Products', value: now.products, prev: prev.products },
          ]}
        />
      </Card>

      <Card title="Consistency" right="12 weeks">
        <WeeklyBars weeks={weeklyLogged(entries, 12)} />
      </Card>

      <Card title="Last 4 Weeks" right={`${month.filter((d) => d.logged).length} of 28 days`}>
        <Heatmap days={month} />
      </Card>

      <SectionHeader title="Skin Diary" right={<LinkText label="See All" onPress={onOpenDiary} />} />
      {photos.length > 0 ? (
        <View style={styles.grid}>
          {photos.slice(0, 6).map((e) => (
            <Pressable key={e.id} style={styles.gridCell} onPress={() => onOpenEntry(e)} accessibilityRole="imagebutton">
              <Image source={{ uri: e.photoUri }} style={styles.gridImg} />
            </Pressable>
          ))}
        </View>
      ) : (
        <Pressable style={styles.emptyCard} onPress={onOpenDiary}>
          <SymbolView name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} size={22} tintColor={colors.tertiary} />
          <Text style={styles.empty}>Take today’s photo to start your streak.</Text>
        </Pressable>
      )}

      <SectionHeader title="Trophies" right={`${earned} of ${awards.length}`} />
      <Trophies items={awards} />

      <Card title="Leaderboard" right="Sample community">
        <Leaderboard members={MEMBERS} me={me} />
      </Card>

      <InviteCard email={profile.email} />

      <SectionHeader title="Your Skin" />
      <View style={styles.list}>
        {skin.map((s, i) => (
          <View key={s.label} style={[styles.row, i > 0 && styles.rowLine]}>
            <Text style={styles.rowLabel}>{s.label}</Text>
            <Text style={styles.rowValue} numberOfLines={1}>{s.value}</Text>
          </View>
        ))}
      </View>

      <View style={[styles.list, styles.listGap]}>
        <Pressable style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={onUndertone} accessibilityRole="button">
          <View style={styles.rowIcon}>
            <SymbolView name={{ ios: 'paintpalette.fill', android: 'palette', web: 'palette' }} size={16} tintColor="#fff" />
          </View>
          <Text style={styles.rowLabel}>Undertone Quiz</Text>
          <Chevron />
        </Pressable>
      </View>

      {onManageSubscription && (
        <View style={[styles.list, styles.listGap]}>
          <Pressable style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={onManageSubscription} accessibilityRole="button">
            <View style={styles.rowIcon}>
              <SymbolView name={{ ios: 'creditcard.fill', android: 'credit_card', web: 'credit_card' }} size={16} tintColor="#fff" />
            </View>
            <Text style={styles.rowLabel}>Manage Subscription</Text>
            <Chevron />
          </Pressable>
        </View>
      )}

      {onSignOut && (
        <View style={[styles.list, styles.listGap]}>
          <Pressable style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={onSignOut} accessibilityRole="button">
            <Text style={styles.signOut}>Sign Out</Text>
          </Pressable>
        </View>
      )}

      {onDeleteAccount && (
        <Pressable onPress={onDeleteAccount} accessibilityRole="button" style={styles.deleteBtn} hitSlop={8}>
          <Text style={styles.deleteText}>Delete Account</Text>
        </Pressable>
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

function LinkText({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="link">
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

const CHEVRON: SymbolViewProps['name'] = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' };

function Chevron() {
  return <SymbolView name={CHEVRON} size={13} weight="semibold" tintColor={colors.tertiary} />;
}

const styles = StyleSheet.create({
  body: { paddingBottom: 48 },

  topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 4 },

  header: { alignItems: 'center', paddingHorizontal: 24, marginTop: -8 },
  avatar: {
    width: 84, height: 84, borderRadius: 42, backgroundColor: colors.roseSoft,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  avatarText: { color: colors.rose, fontSize: 34, fontWeight: '600' },
  handle: { fontSize: 26, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 },
  summary: { fontSize: 15, color: colors.muted, marginTop: 4 },

  headStats: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 24, paddingVertical: 16,
    backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous',
  },
  headStat: { flex: 1, alignItems: 'center' },
  headStatValue: { fontSize: 24, fontWeight: '600', color: colors.ink, fontVariant: ['tabular-nums'] },
  headStatLabel: { fontSize: 12, color: colors.muted, marginTop: 2 },
  vRule: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.separator, marginVertical: 4 },

  link: { color: colors.rose, fontSize: 15 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: 14 },
  gridCell: { width: '33.333%', padding: 2 },
  gridImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: 14, borderCurve: 'continuous', backgroundColor: colors.line },
  emptyCard: {
    alignItems: 'center', gap: 8, marginHorizontal: 16, paddingVertical: 24, paddingHorizontal: 16,
    backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous',
  },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center' },

  list: {
    marginHorizontal: 16, backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous',
    overflow: 'hidden',
  },
  listGap: { marginTop: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 16 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  rowPressed: { backgroundColor: colors.grouped },
  rowIcon: {
    width: 28, height: 28, borderRadius: 7, borderCurve: 'continuous', backgroundColor: colors.rose,
    alignItems: 'center', justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: 17, color: colors.ink },
  rowValue: { flexShrink: 1, maxWidth: '60%', fontSize: 17, color: colors.muted, textAlign: 'right' },
  signOut: { flex: 1, fontSize: 17, color: colors.bad, textAlign: 'center' },
  deleteBtn: { alignSelf: 'center', marginTop: 18, padding: 6 },
  deleteText: { fontSize: 14, color: colors.muted, textDecorationLine: 'underline' },
});
