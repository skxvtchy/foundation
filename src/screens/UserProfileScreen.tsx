import { router } from 'expo-router';
import { Image } from '../components/CachedImage';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { FollowButton } from '../components/FollowButton';
import { GlassIconButton } from '../components/GlassIconButton';
import { FadeIn, PressableScale } from '../components/Motion';
import { SuggestedPeople } from '../components/SuggestedPeople';
import { FEED } from '../data/feed';
import { MEMBERS } from '../data/leaderboard';
import { LOOKS } from '../data/looks';
import { isSupabaseConfigured } from '../lib/supabase';
import { PublicProfile, useSocial } from '../SocialContext';
import { createStyles, radius, useTheme } from '../theme';


/** Someone else's profile, laid out like your own You page. */
export function UserProfileScreen({ username, onBack }: { username: string; onBack: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, byUsernames, counts, isFollowing, version } = useSocial();
  const [person, setPerson] = useState<PublicProfile | null | undefined>(undefined);
  const [stats, setStats] = useState<{ followers: number; following: number } | null>(null);
  const sample = MEMBERS.find((m) => m.user === username);
  const posts = FEED.filter((p) => p.user === username);
  // Posts without a kind are makeup looks (the sample feed predates kinds).
  const kindOf = (p: (typeof posts)[number]) => p.kind ?? (p.lookId ? 'makeup' : 'skincare');
  const [kind, setKind] = useState<'skincare' | 'makeup'>(() => (posts.some((p) => kindOf(p) === 'skincare') ? 'skincare' : 'makeup'));
  const shown = posts.filter((p) => kindOf(p) === kind);

  useEffect(() => {
    if (!me || !isSupabaseConfigured) return;
    let live = true;
    byUsernames([username])
      .then((found) => live && setPerson(found[username] ?? null))
      .catch(() => live && setPerson(null));
    return () => {
      live = false;
    };
  }, [me, username, byUsernames]);

  useEffect(() => {
    if (!person) return;
    let live = true;
    counts(person.id)
      .then((c) => live && setStats(c))
      .catch(() => {});
    return () => {
      live = false;
    };
    // `version` reloads counts after you follow or unfollow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, version]);

  const loading = me && isSupabaseConfigured && person === undefined;
  const isMe = !!me && person?.id === me.id;
  const following = person ? isFollowing(person.id) : false;
  // Private accounts only show their activity to followers.
  const locked = !!person && !person.is_public && !isMe && !following;
  const name = person?.display_name || username;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <View style={styles.topBar}>
        <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={onBack} accessibilityLabel="Back" />
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.rose} />
      ) : person === null && !sample ? (
        <Text style={styles.empty}>This account doesn’t exist, or it’s private.</Text>
      ) : (
        <>
          {/* Header: avatar left, name and counts beside it (same as the You page) */}
          <FadeIn style={styles.header}>
            <Avatar uri={person?.avatar_url} name={name} color={person?.avatar_color ?? sample?.avatar} size={84} />
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {name}
                </Text>
                {person && !person.is_public && (
                  <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={16} tintColor={colors.muted} fallback={null} />
                )}
              </View>
              <Text style={styles.summary} numberOfLines={1}>@{username}</Text>
              <View style={styles.followRow}>
                <Count label="Following" value={stats?.following} />
                <Count label="Followers" value={stats?.followers} />
              </View>
            </View>
          </FadeIn>
          {!!person?.bio && <Text style={styles.bio}>{person.bio}</Text>}

          <FadeIn delay={60} style={styles.actions}>
            {isMe ? (
              <View style={{ flex: 1 }}>
                <PressableScale style={styles.actionBtn} onPress={() => router.push('/edit-profile')} accessibilityRole="button">
                  <Text style={styles.actionText}>Edit profile</Text>
                </PressableScale>
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <FollowButton profileId={person?.id} always wide />
              </View>
            )}
          </FadeIn>

          {!isMe && (
            <View style={styles.suggested}>
              <SuggestedPeople onSeeAll={() => router.push('/search')} inset={20} exclude={username} />
            </View>
          )}

          {/* Streak card, the same as on Home */}
          <FadeIn delay={120} style={styles.statsCard}>
            <View style={styles.statMain}>
              <View style={styles.flame}>
                <SymbolView name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }} size={24} tintColor={colors.rose} fallback={null} />
              </View>
              <View>
                <Text style={styles.statBig}>{sample?.streak ?? 0}</Text>
                <Text style={styles.statLabel}>day streak</Text>
              </View>
            </View>
            <View style={styles.statDivider} />
            <HeadStat value={sample?.days ?? 0} label="This month" />
            <View style={styles.statDivider} />
            <HeadStat value={posts.length} label="Posts" />
          </FadeIn>

          <Text style={styles.section}>Activities</Text>
          {/* Skincare / Makeup, the same switcher as Home */}
          <View style={styles.segment}>
            {(['skincare', 'makeup'] as const).map((k) => (
              <Pressable
                key={k}
                onPress={() => setKind(k)}
                style={[styles.segBtn, kind === k && styles.segOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: kind === k }}
              >
                <Text style={[styles.segText, kind === k && styles.segTextOn]}>{k === 'skincare' ? 'Skincare' : 'Makeup'}</Text>
              </Pressable>
            ))}
          </View>
          {locked ? (
            <View style={styles.emptyCard}>
              <View style={styles.privateIcon}>
                <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={22} tintColor={colors.rose} fallback={null} />
              </View>
              <Text style={styles.privateTitle}>This account is private</Text>
              <Text style={styles.empty}>Follow @{username} to see their activity.</Text>
            </View>
          ) : shown.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.empty}>No {kind === 'skincare' ? 'skincare' : 'makeup'} posts yet.</Text>
            </View>
          ) : (
            shown.map((p, i) => {
              const look = LOOKS.find((l) => l.id === p.lookId);
              return (
                <FadeIn key={p.id} delay={Math.min(160 + i * 50, 400)} style={styles.activity}>
                  {p.image ? (
                    <Image source={p.image} style={styles.activityImg} />
                  ) : (
                    <View style={[styles.activityImg, styles.activityNoImg]}>
                      <SymbolView name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }} size={22} tintColor={colors.rose} />
                    </View>
                  )}
                  <View style={styles.activityBody}>
                    <Text style={styles.activityDate}>{p.ago} ago</Text>
                    <Text style={styles.activityTitle} numberOfLines={1}>{look ? look.name : kind === 'skincare' ? 'Skincare routine' : 'New look'}</Text>
                    <Text style={styles.activityNote} numberOfLines={3}>{p.caption}</Text>
                    <View style={styles.activityStats}>
                      <ActivityStat label="Products" value={String(p.productIds.length)} />
                      <ActivityStat label="Likes" value={p.likes.toLocaleString()} />
                    </View>
                  </View>
                </FadeIn>
              );
            })
          )}
        </>
      )}
    </ScrollView>
  );
}

function Count({ label, value }: { label: string; value: number | undefined }) {
  const styles = useStyles();
  return (
    <View>
      <Text style={styles.countLabel}>{label}</Text>
      <Text style={styles.countNum}>{value ?? '–'}</Text>
    </View>
  );
}

function HeadStat({ value, label, accent }: { value: number; label: string; accent?: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.headStat}>
      <Text style={[styles.headStatValue, accent && value > 0 && { color: colors.rose }]}>{value}</Text>
      <Text style={styles.headStatLabel}>{label}</Text>
    </View>
  );
}

function ActivityStat({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.activityStatLabel}>{label}</Text>
      <Text style={styles.activityStatValue}>{value}</Text>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  body: { paddingBottom: 48 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, marginTop: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, fontSize: 24, fontWeight: '600', color: colors.ink, letterSpacing: -0.4 },
  summary: { fontSize: 14, color: colors.muted, marginTop: 2 },
  bio: { fontSize: 15, lineHeight: 21, color: colors.ink, marginTop: 14, paddingHorizontal: 20 },
  followRow: { flexDirection: 'row', gap: 24, marginTop: 10 },
  countNum: { fontSize: 18, fontWeight: '600', color: colors.ink },
  countLabel: { fontSize: 12, color: colors.muted },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, marginTop: 18 },
  actionBtn: { alignItems: 'center', paddingVertical: 11, borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.card },
  actionText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  suggested: { marginTop: 22 },
  statsCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.roseTint, borderRadius: radius + 4, marginHorizontal: 20,
    marginTop: 24, paddingVertical: 18, paddingHorizontal: 18, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.roseSoft,
  },
  statMain: { flex: 1.4, flexDirection: 'row', alignItems: 'center', gap: 12 },
  flame: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  statBig: { color: colors.ink, fontSize: 34, fontWeight: '400', fontVariant: ['tabular-nums'], lineHeight: 38 },
  statLabel: { color: colors.muted, fontSize: 12, fontWeight: '500' },
  statDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.separator },
  segment: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 999, padding: 3, marginHorizontal: 20, marginBottom: 14 },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segOn: { backgroundColor: colors.card, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  segText: { fontSize: 14, color: colors.muted },
  segTextOn: { color: colors.ink, fontWeight: '500' },
  headStat: { flex: 1, alignItems: 'center' },
  headStatValue: { fontSize: 22, fontWeight: '400', color: colors.ink, fontVariant: ['tabular-nums'] },
  headStatLabel: { fontSize: 12, color: colors.muted, marginTop: 2 },
  section: { fontSize: 20, fontWeight: '500', color: colors.ink, marginHorizontal: 20, marginTop: 28, marginBottom: 12 },
  // Bordered cards with the photo on the left, like Home's rows.
  activity: {
    flexDirection: 'row', gap: 14, marginHorizontal: 20, marginBottom: 10, padding: 10, borderRadius: radius + 4,
    borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  activityImg: { width: 104, height: 132, borderRadius: radius, backgroundColor: colors.fill },
  activityNoImg: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.roseTint },
  activityBody: { flex: 1, paddingVertical: 4 },
  activityDate: { fontSize: 12, color: colors.muted },
  activityTitle: { fontSize: 16, fontWeight: '500', color: colors.ink, marginTop: 2 },
  activityNote: { fontSize: 13, color: colors.ink, marginTop: 4, lineHeight: 18 },
  activityStats: { flexDirection: 'row', marginTop: 'auto', paddingTop: 8 },
  activityStatLabel: { fontSize: 11, color: colors.muted },
  activityStatValue: { fontSize: 15, fontWeight: '500', color: colors.ink, marginTop: 1 },
  emptyCard: {
    alignItems: 'center', gap: 6, marginHorizontal: 20, paddingVertical: 28, paddingHorizontal: 16,
    backgroundColor: colors.card, borderRadius: radius + 4, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line,
  },
  privateIcon: {
    width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.roseSoft, marginBottom: 6,
  },
  privateTitle: { fontSize: 17, fontWeight: '600', color: colors.ink },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center', paddingHorizontal: 20 },
}));
