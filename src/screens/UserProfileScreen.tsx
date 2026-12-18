import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { FollowButton } from '../components/FollowButton';
import { GlassIconButton } from '../components/GlassIconButton';
import { SuggestedPeople } from '../components/SuggestedPeople';
import { FEED } from '../data/feed';
import { MEMBERS } from '../data/leaderboard';
import { LOOKS } from '../data/looks';
import { isSupabaseConfigured } from '../lib/supabase';
import { reportFlow } from '../reportFlow';
import { PublicProfile, useSocial } from '../SocialContext';
import { colors } from '../theme';

const CARD_RADIUS = 16;

/** Someone else's profile, laid out like your own You page. */
export function UserProfileScreen({ username, onBack }: { username: string; onBack: () => void }) {
  const { me, byUsernames, counts, isFollowing, version, report } = useSocial();
  const [person, setPerson] = useState<PublicProfile | null | undefined>(undefined);
  const [stats, setStats] = useState<{ followers: number; following: number } | null>(null);
  const sample = MEMBERS.find((m) => m.user === username);
  const posts = FEED.filter((p) => p.user === username);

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
  const canReport = !!me && !!person && !isMe;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <View style={styles.topBar}>
        <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={onBack} accessibilityLabel="Back" />
        <View style={{ flex: 1 }} />
        {canReport && (
          <GlassIconButton
            icon={{ ios: 'flag', android: 'flag', web: 'flag' }}
            onPress={() => reportFlow(username, (reason) => report(person!.id, reason))}
            accessibilityLabel={`Report @${username}`}
          />
        )}
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.rose} />
      ) : person === null && !sample ? (
        <Text style={styles.empty}>This account doesn’t exist, or it’s private.</Text>
      ) : (
        <>
          {/* Header: avatar left, name and counts beside it (same as the You page) */}
          <View style={styles.header}>
            <Avatar uri={person?.avatar_url} name={name} color={person?.avatar_color ?? sample?.avatar} size={84} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {name}
                {person && !person.is_public ? '  🔒' : ''}
              </Text>
              <Text style={styles.summary} numberOfLines={1}>@{username}</Text>
              <View style={styles.followRow}>
                <Count label="Following" value={stats?.following} />
                <Count label="Followers" value={stats?.followers} />
              </View>
            </View>
          </View>

          <View style={styles.actions}>
            {isMe ? (
              <Pressable style={styles.actionBtn} onPress={() => router.push('/edit-profile')} accessibilityRole="button">
                <Text style={styles.actionText}>Edit profile</Text>
              </Pressable>
            ) : me && person ? (
              <View style={{ flex: 1 }}>
                <FollowButton profileId={person.id} />
              </View>
            ) : (
              <Text style={styles.hint}>Sign in to follow people.</Text>
            )}
          </View>

          {!isMe && (
            <View style={styles.suggested}>
              <SuggestedPeople onSeeAll={() => router.push('/search')} inset={16} exclude={username} />
            </View>
          )}

          <View style={styles.headStats}>
            <HeadStat value={sample?.streak ?? 0} label="Streak" accent />
            <View style={styles.vRule} />
            <HeadStat value={sample?.days ?? 0} label="This month" />
            <View style={styles.vRule} />
            <HeadStat value={posts.length} label="Looks" />
          </View>

          <Text style={styles.section}>Activities</Text>
          {locked ? (
            <View style={styles.emptyCard}>
              <Text style={styles.privateEmoji}>🔒</Text>
              <Text style={styles.privateTitle}>This account is private</Text>
              <Text style={styles.empty}>Follow @{username} to see their activity.</Text>
            </View>
          ) : posts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.empty}>No activity yet.</Text>
            </View>
          ) : (
            posts.map((p) => {
              const look = LOOKS.find((l) => l.id === p.lookId);
              return (
                <View key={p.id} style={styles.activity}>
                  <View style={styles.activityHead}>
                    <Avatar uri={person?.avatar_url} name={name} color={person?.avatar_color ?? p.avatar} size={36} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.activityName}>{name}</Text>
                      <Text style={styles.activityDate}>{p.ago} ago</Text>
                    </View>
                  </View>
                  <Text style={styles.activityTitle}>{look ? `${look.name} ${look.emoji}` : 'New look ✨'}</Text>
                  <Text style={styles.activityNote} numberOfLines={2}>{p.caption}</Text>
                  <View style={styles.activityStats}>
                    <ActivityStat label="Products" value={String(p.productIds.length)} />
                    <ActivityStat label="Likes" value={p.likes.toLocaleString()} />
                    <ActivityStat label="Streak" value={sample ? `${sample.streak}d` : '–'} />
                  </View>
                  {p.image && <Image source={p.image} style={styles.activityImg} />}
                </View>
              );
            })
          )}
        </>
      )}
    </ScrollView>
  );
}

function Count({ label, value }: { label: string; value: number | undefined }) {
  return (
    <View>
      <Text style={styles.countLabel}>{label}</Text>
      <Text style={styles.countNum}>{value ?? '–'}</Text>
    </View>
  );
}

function HeadStat({ value, label, accent }: { value: number; label: string; accent?: boolean }) {
  return (
    <View style={styles.headStat}>
      <Text style={[styles.headStatValue, accent && value > 0 && { color: colors.rose }]}>{value}</Text>
      <Text style={styles.headStatLabel}>{label}</Text>
    </View>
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

const styles = StyleSheet.create({
  body: { paddingBottom: 48 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, marginTop: 4 },
  name: { fontSize: 24, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  summary: { fontSize: 14, color: colors.muted, marginTop: 2 },
  followRow: { flexDirection: 'row', gap: 24, marginTop: 10 },
  countNum: { fontSize: 18, fontWeight: '800', color: colors.ink },
  countLabel: { fontSize: 12, color: colors.muted },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 18 },
  actionBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10, backgroundColor: colors.card },
  actionText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  hint: { color: colors.muted, fontSize: 14 },
  suggested: { marginTop: 22 },
  headStats: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 24, paddingVertical: 16,
    backgroundColor: colors.card, borderRadius: CARD_RADIUS, borderCurve: 'continuous',
  },
  headStat: { flex: 1, alignItems: 'center' },
  headStatValue: { fontSize: 24, fontWeight: '600', color: colors.ink, fontVariant: ['tabular-nums'] },
  headStatLabel: { fontSize: 12, color: colors.muted, marginTop: 2 },
  vRule: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.separator, marginVertical: 4 },
  section: { fontSize: 22, fontWeight: '800', color: colors.ink, marginHorizontal: 20, marginTop: 28, marginBottom: 12 },
  activity: {
    marginHorizontal: 16, marginBottom: 12, backgroundColor: colors.card, borderRadius: CARD_RADIUS,
    borderCurve: 'continuous', padding: 14, overflow: 'hidden',
  },
  activityHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  activityName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  activityDate: { fontSize: 12, color: colors.muted, marginTop: 1 },
  activityTitle: { fontSize: 19, fontWeight: '800', color: colors.ink, marginTop: 12 },
  activityNote: { fontSize: 14, color: colors.ink, marginTop: 4, lineHeight: 19 },
  activityStats: { flexDirection: 'row', marginTop: 12 },
  activityStatLabel: { fontSize: 12, color: colors.muted },
  activityStatValue: { fontSize: 20, fontWeight: '700', color: colors.ink, marginTop: 1 },
  activityImg: { height: 260, marginTop: 12, marginHorizontal: -14, marginBottom: -14, backgroundColor: colors.line },
  emptyCard: {
    alignItems: 'center', gap: 6, marginHorizontal: 16, paddingVertical: 24, paddingHorizontal: 16,
    backgroundColor: colors.card, borderRadius: CARD_RADIUS, borderCurve: 'continuous',
  },
  privateEmoji: { fontSize: 32 },
  privateTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center' },
});
