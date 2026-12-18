import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { FollowButton } from '../components/FollowButton';
import { FEED } from '../data/feed';
import { MEMBERS } from '../data/leaderboard';
import { LOOKS } from '../data/looks';
import { isSupabaseConfigured } from '../lib/supabase';
import { reportFlow } from '../reportFlow';
import { PublicProfile, useSocial } from '../SocialContext';
import { colors, radius } from '../theme';

/** Someone else's profile: picture, counts, Follow button and their looks. */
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
  // Private accounts only show their posts to followers.
  const locked = !!person && !person.is_public && !isMe && !following;
  const name = person?.display_name || username;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.topBar}>
        <Pressable onPress={onBack} style={styles.back} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <SymbolView name="chevron.left" size={16} weight="semibold" tintColor={colors.ink} fallback={<Text style={styles.backText}>‹</Text>} />
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>@{username}</Text>
        {me && person && person.id !== me.id ? (
          <Pressable
            onPress={() => reportFlow(username, (reason) => report(person.id, reason))}
            style={styles.back}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Report @${username}`}
          >
            <SymbolView name="flag" size={15} tintColor={colors.ink} fallback={<Text style={styles.backText}>⚑</Text>} />
          </Pressable>
        ) : (
          <View style={styles.back} />
        )}
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.rose} />
      ) : person === null && !sample ? (
        <Text style={styles.empty}>This account doesn’t exist, or it’s private.</Text>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.header}>
            <Avatar uri={person?.avatar_url} name={name} color={person?.avatar_color ?? sample?.avatar} size={84} />
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>{name}</Text>
                {person && !person.is_public && <Text style={styles.lock}>🔒</Text>}
              </View>
              <Text style={styles.handle}>@{username}</Text>
              <View style={styles.counts}>
                <Count label="Posts" value={posts.length} />
                <Count label="Followers" value={stats?.followers} />
                <Count label="Following" value={stats?.following} />
              </View>
            </View>
          </View>

          {sample && <Text style={styles.streak}>🔥 {sample.streak}-day streak · {sample.days} days logged this month</Text>}

          <View style={styles.actions}>
            {isMe ? (
              <Pressable style={styles.editBtn} onPress={() => router.push('/edit-profile')} accessibilityRole="button">
                <Text style={styles.editText}>Edit profile</Text>
              </Pressable>
            ) : me && person ? (
              <View style={{ flex: 1 }}>
                <FollowButton profileId={person.id} />
              </View>
            ) : (
              <Text style={styles.hint}>Sign in to follow people.</Text>
            )}
          </View>

          {locked ? (
            <View style={styles.private}>
              <Text style={styles.privateEmoji}>🔒</Text>
              <Text style={styles.privateTitle}>This account is private</Text>
              <Text style={styles.privateText}>Follow @{username} to see their looks.</Text>
            </View>
          ) : posts.length === 0 ? (
            <Text style={styles.empty}>No looks posted yet.</Text>
          ) : (
            <View style={styles.grid}>
              {posts.map((p) => {
                const look = LOOKS.find((l) => l.id === p.lookId);
                return (
                  <View key={p.id} style={styles.cell}>
                    <Image source={p.image} style={styles.cellImg} />
                    {look && (
                      <View style={styles.cellTag}>
                        <Text style={styles.cellTagText} numberOfLines={1}>{look.emoji} {look.name}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function Count({ label, value }: { label: string; value: number | undefined }) {
  return (
    <View>
      <Text style={styles.countNum}>{value ?? '–'}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F3EDEF', alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 22, color: colors.ink, fontWeight: '600' },
  topTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  body: { padding: 20, paddingBottom: 48 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 22, fontWeight: '800', color: colors.ink, flexShrink: 1 },
  lock: { fontSize: 15 },
  handle: { fontSize: 14, color: colors.muted, marginTop: 1 },
  counts: { flexDirection: 'row', gap: 22, marginTop: 10 },
  countNum: { fontSize: 18, fontWeight: '800', color: colors.ink },
  countLabel: { fontSize: 12, color: colors.muted },
  streak: { fontSize: 14, color: colors.ink, marginTop: 16 },
  actions: { flexDirection: 'row', marginTop: 16 },
  editBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10, backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.line,
  },
  editText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  hint: { color: colors.muted, fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 20, marginHorizontal: -2 },
  cell: { width: '50%', padding: 2 },
  cellImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius, backgroundColor: colors.line },
  cellTag: {
    position: 'absolute', left: 10, bottom: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start',
  },
  cellTagText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  private: { alignItems: 'center', marginTop: 40, gap: 6 },
  privateEmoji: { fontSize: 36 },
  privateTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  privateText: { fontSize: 15, color: colors.muted },
  empty: { textAlign: 'center', color: colors.muted, fontSize: 15, marginTop: 40, paddingHorizontal: 32 },
});
