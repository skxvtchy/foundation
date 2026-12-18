import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GlassIconButton } from '../components/GlassIconButton';
import { Avatar } from '../components/Avatar';
import { InviteCard } from '../components/InviteCard';
import { SuggestedPeople } from '../components/SuggestedPeople';
import {
  Card, Heatmap, Leaderboard, SectionHeader, Trophies, WeekStats, WeeklyBars, cardRadius,
} from '../components/ProfileCards';
import { FEED } from '../data/feed';
import { MEMBERS } from '../data/leaderboard';
import { Profile, TIER_LABEL } from '../data/products';
import { addDays, formatDate, today } from '../dates';
import {
  currentStreak, last28, loggedDays, longestStreak, photoDays, trophies, weekStart, weekSummary, weeklyLogged,
} from '../stats';
import { useApp } from '../AppDataContext';
import { openUser } from '../openUser';
import { useSocial } from '../SocialContext';
import { colors } from '../theme';
import { JournalEntry, Rating } from '../useAppData';
import { CONCERN_LABEL, SKIN_LABEL } from './ProductsScreen';

type Props = {
  profile: Profile;
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  onEdit: () => void;
  onEditProfile: () => void;
  onBack?: () => void;
  onUndertone: () => void;
  onOpenEntry: (entry: JournalEntry) => void;
  onOpenDiary: () => void;
  onSignOut?: () => void;
  onManageSubscription?: () => void;
  onDeleteAccount?: () => void;
  onOpenPeople: (tab: 'followers' | 'following' | 'find') => void;
};

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function ProfileScreen({ profile, entries, ratings, onEdit, onEditProfile, onBack, onUndertone, onOpenEntry, onOpenDiary, onSignOut, onManageSubscription, onDeleteAccount, onOpenPeople }: Props) {
  const social = useSocial();
  const { saved } = useApp();
  // Saved sample posts, newest save first (real posts need the feed loaded, so they aren't listed yet).
  const savedPosts = saved.map((id) => FEED.find((p) => p.id === id)).filter((p) => !!p);
  const handle = social.me?.username ?? profile.username ?? profile.email.split('@')[0];
  const displayName = social.me?.display_name ?? profile.displayName;
  const bio = social.me?.bio ?? profile.bio;
  const avatarUri = profile.avatarUri ?? social.me?.avatar_url ?? undefined;
  const [counts, setCounts] = useState<{ followers: number; following: number } | null>(null);
  const { me, counts: loadCounts, version } = social;
  useEffect(() => {
    if (!me) return;
    let live = true;
    loadCounts(me.id).then((c) => live && setCounts(c)).catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when you follow/unfollow (version)
  }, [me, version]);
  const photos = entries.filter((e) => e.photoUri && !e.lookId);
  const streak = currentStreak(entries);
  const best = longestStreak(entries);

  const thisWeek = weekStart(today());
  const now = weekSummary(entries, thisWeek);
  const prev = weekSummary(entries, addDays(thisWeek, -7));

  const monthPrefix = today().slice(0, 7);
  const daysThisMonth = [...loggedDays(entries)].filter((d) => d.startsWith(monthPrefix)).length;
  const meRow = { user: handle, avatar: colors.rose, streak, days: daysThisMonth };

  const awards = trophies(entries, ratings);
  // One activity per day, newest first.
  const recent = [...new Map(entries.map((e) => [e.date, e])).values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const logged = loggedDays(entries);
  const entryStreak = (date: string) => {
    let n = 0;
    for (let d = date; logged.has(d); d = addDays(d, -1)) n++;
    return n;
  };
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
        {onBack && (
          <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={onBack} accessibilityLabel="Back" />
        )}
        <View style={{ flex: 1 }} />
        <GlassIconButton icon={{ ios: 'gearshape', android: 'settings', web: 'settings' }} onPress={onEdit} accessibilityLabel="Settings" />
      </View>

      {/* Strava-style header: avatar left, name and counts beside it */}
      <View style={styles.header}>
        <Pressable onPress={onEditProfile} accessibilityRole="button" accessibilityLabel="Edit profile picture">
          <Avatar uri={avatarUri} name={displayName || handle} color={me?.avatar_color} size={84} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.handle} numberOfLines={1}>{displayName || handle}</Text>
          <Text style={styles.summary} numberOfLines={1}>
            @{handle} · {SKIN_LABEL[profile.skinType].replace(' skin', '')} · {cap(profile.undertone)}
          </Text>
          <View style={styles.followRow}>
            <Pressable onPress={() => onOpenPeople('following')} accessibilityRole="button" hitSlop={6}>
              <Text style={styles.followLabel}>Following</Text>
              <Text style={styles.followNum}>{me ? (counts?.following ?? '–') : 0}</Text>
            </Pressable>
            <Pressable onPress={() => onOpenPeople('followers')} accessibilityRole="button" hitSlop={6}>
              <Text style={styles.followLabel}>Followers</Text>
              <Text style={styles.followNum}>{me ? (counts?.followers ?? '–') : 0}</Text>
            </Pressable>
          </View>
        </View>
      </View>
      {!!bio && <Text style={styles.bio}>{bio}</Text>}

      <View style={styles.actions}>
        <Pressable style={({ pressed }) => [styles.actionBtn, pressed && styles.rowPressed]} onPress={onEditProfile} accessibilityRole="button">
          <Text style={styles.actionText}>Edit profile</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.actionBtn, pressed && styles.rowPressed]} onPress={onEdit} accessibilityRole="button">
          <Text style={styles.actionText}>Settings</Text>
        </Pressable>
      </View>

      <View style={styles.suggested}>
        <SuggestedPeople onSeeAll={() => onOpenPeople('find')} inset={16} />
      </View>

      <View style={styles.headStats}>
        <HeadStat value={streak} label="Streak" accent />
        <View style={styles.vRule} />
        <HeadStat value={best} label="Best" />
        <View style={styles.vRule} />
        <HeadStat value={photoDays(entries).size} label="Photos" />
      </View>

      {/* Activities: your recent logs, like Strava's activity feed */}
      <SectionHeader title="Activities" right={<LinkText label="See All" onPress={onOpenDiary} />} />
      {recent.length === 0 ? (
        <Pressable style={styles.emptyCard} onPress={onOpenDiary}>
          <Text style={styles.empty}>No activity yet. Record today’s skin to start.</Text>
        </Pressable>
      ) : (
        recent.map((e) => (
          <Pressable key={e.id} style={({ pressed }) => [styles.activity, pressed && { opacity: 0.9 }]} onPress={() => onOpenEntry(e)}>
            <View style={styles.activityHead}>
              <View style={[styles.miniAvatar, me && { backgroundColor: me.avatar_color }]}>
                <Text style={styles.miniAvatarText}>{handle[0]?.toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.activityName}>{handle}</Text>
                <Text style={styles.activityDate}>{e.date === today() ? 'Today' : formatDate(e.date)}</Text>
              </View>
            </View>
            <Text style={styles.activityTitle}>{e.lookId ? 'Tried a new look ✨' : e.photoUri ? 'Skin check-in 📸' : 'Routine logged 🧴'}</Text>
            {e.note ? <Text style={styles.activityNote} numberOfLines={2}>{e.note}</Text> : null}
            <View style={styles.activityStats}>
              <ActivityStat label="Products" value={String(e.productIds.length)} />
              <ActivityStat label="Photo" value={e.photoUri ? '✓' : '–'} />
              <ActivityStat label="Streak" value={entryStreak(e.date) > 0 ? `${entryStreak(e.date)}d` : '–'} />
            </View>
            {e.photoUri && <Image source={{ uri: e.photoUri }} style={styles.activityImg} />}
          </Pressable>
        ))
      )}

      {/* Posts you've saved from the feed */}
      <SectionHeader title="Saved" right={savedPosts.length > 0 ? <Text style={styles.savedCount}>{savedPosts.length}</Text> : undefined} />
      {savedPosts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.empty}>Tap the bookmark on a post to save it here.</Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {savedPosts.map((p) => (
            <Pressable key={p.id} style={styles.gridCell} onPress={() => openUser(p.user)} accessibilityRole="imagebutton" accessibilityLabel={`Saved post by @${p.user}`}>
              {p.image ? <Image source={p.image} style={styles.gridImg} /> : <View style={styles.gridImg} />}
            </Pressable>
          ))}
        </View>
      )}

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

      <SectionHeader title="Skincare History" right={<LinkText label="See All" onPress={onOpenDiary} />} />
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
        <Leaderboard members={MEMBERS} me={meRow} />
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

function ActivityStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.activityStatLabel}>{label}</Text>
      <Text style={styles.activityStatValue}>{value}</Text>
    </View>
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

  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, marginTop: 4 },
  avatar: {
    width: 84, height: 84, borderRadius: 42, backgroundColor: colors.roseSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: colors.rose, fontSize: 34, fontWeight: '600' },
  handle: { fontSize: 24, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  summary: { fontSize: 14, color: colors.muted, marginTop: 2 },
  bio: { fontSize: 15, lineHeight: 21, color: colors.ink, paddingHorizontal: 20, marginTop: 12 },

  headStats: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 24, paddingVertical: 16,
    backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous',
  },
  headStat: { flex: 1, alignItems: 'center' },
  headStatValue: { fontSize: 24, fontWeight: '600', color: colors.ink, fontVariant: ['tabular-nums'] },
  headStatLabel: { fontSize: 12, color: colors.muted, marginTop: 2 },
  vRule: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.separator, marginVertical: 4 },

  link: { color: colors.rose, fontSize: 15 },
  savedCount: { color: colors.muted, fontSize: 15 },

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
  followRow: { flexDirection: 'row', gap: 24, marginTop: 10 },
  followNum: { fontSize: 18, fontWeight: '800', color: colors.ink },
  followLabel: { fontSize: 12, color: colors.muted },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 18 },
  suggested: { marginTop: 22 },
  actionBtn: {
    flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10,
    borderRadius: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line,
  },
  actionPrimary: { backgroundColor: colors.rose, borderColor: colors.rose },
  actionText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  activity: {
    marginHorizontal: 16, marginBottom: 12, backgroundColor: colors.card, borderRadius: cardRadius,
    borderCurve: 'continuous', padding: 14, overflow: 'hidden',
  },
  activityHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
  miniAvatarText: { color: '#fff', fontWeight: '800' },
  activityName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  activityDate: { fontSize: 12, color: colors.muted, marginTop: 1 },
  activityTitle: { fontSize: 19, fontWeight: '800', color: colors.ink, marginTop: 12 },
  activityNote: { fontSize: 14, color: colors.ink, marginTop: 4, lineHeight: 19 },
  activityStats: { flexDirection: 'row', marginTop: 12 },
  activityStatLabel: { fontSize: 12, color: colors.muted },
  activityStatValue: { fontSize: 20, fontWeight: '700', color: colors.ink, marginTop: 1 },
  activityImg: { height: 260, marginTop: 12, marginHorizontal: -14, marginBottom: -14, backgroundColor: colors.line },
  findBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.roseSoft, borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 8,
  },
  findText: { color: colors.rose, fontWeight: '700', fontSize: 14 },
  privacy: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: cardRadius,
    paddingHorizontal: 16, paddingVertical: 12, marginBottom: 16,
  },
  privacyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  privacySub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  deleteBtn: { alignSelf: 'center', marginTop: 18, padding: 6 },
  deleteText: { fontSize: 14, color: colors.muted, textDecorationLine: 'underline' },
});
