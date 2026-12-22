import { router } from 'expo-router';
import { Image } from '../components/CachedImage';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { FollowButton } from '../components/FollowButton';
import { GlassIconButton } from '../components/GlassIconButton';
import { FollowCounts, ProfileCounts } from '../components/FollowCounts';
import { FadeIn } from '../components/Motion';
import { NoPosts } from '../components/NoPosts';
import { Skeleton } from '../components/Skeleton';
import { SectionHeader, Trophies } from '../components/ProfileCards';
import { ProfileButtons } from '../components/ProfileButtons';
import { TriedProducts } from '../components/TriedProducts';
import { WeekLog } from '../components/WeekLog';
import { trophies } from '../stats';
import { JournalEntry } from '../useAppData';
import { CATEGORY_LABEL } from '../data/products';
import { usePostProducts } from '../postProducts';
import { SuggestedPeople } from '../components/SuggestedPeople';
import { Post, postKind, toPost } from '../data/feed';
import { rememberPosts } from '../postCache';
import { isSupabaseConfigured } from '../lib/supabase';
import { PublicProfile, useSocial } from '../SocialContext';
import { createStyles, radius, useTheme } from '../theme';


/** Someone else's profile, laid out like your own You page. */
export function UserProfileScreen({ username, onBack }: { username: string; onBack: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, byUsernames, counts, isFollowing, postsBy, version } = useSocial();
  const [person, setPerson] = useState<PublicProfile | null | undefined>(undefined);
  const [stats, setStats] = useState<ProfileCounts | null>(null);
  const [loadedPosts, setPosts] = useState<Post[] | null>(null);
  const posts = loadedPosts ?? [];
  const [picked, setKind] = useState<'skincare' | 'makeup' | null>(null);
  // Opens on whichever kind they post, until you pick one.
  const kind = picked ?? (posts.length > 0 && !posts.some((p) => postKind(p) === 'makeup') ? 'skincare' : 'makeup');
  const shown = posts.filter((p) => postKind(p) === kind);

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
    postsBy(person.id)
      .then((rows) => live && setPosts(rows.filter((r) => r.author).map(toPost)))
      .catch(() => live && setPosts((p) => p ?? []));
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
  const log: JournalEntry[] = posts.map((p) => ({ id: p.id, date: p.date, photoUri: p.image ? p.id : undefined, note: '', productIds: p.productIds }));
  const kinds = Object.fromEntries(posts.map((p) => [p.id, postKind(p)]));
  // Only the ones their posts show they've earned: the rest of their history is private.
  const earned = trophies(log, {}).filter((t) => t.earned);
  const tried = usePostProducts([...new Set(posts.flatMap((p) => p.productIds))].slice(0, 30), []);
  const open = (p: Post) => {
    rememberPosts(posts.map((x) => ({ post: x, profileId: x.profileId })));
    router.push({ pathname: '/post/[id]', params: { id: p.id } });
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <View style={styles.topBar}>
        <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={onBack} accessibilityLabel="Back" />
      </View>

      {loading ? (
        <View accessibilityLabel="Loading profile" accessible>
          <View style={styles.header}>
            <Skeleton width={92} height={92} radius={46} />
            <View style={{ flex: 1, gap: 9 }}>
              <Skeleton width="62%" height={22} radius={8} />
              <Skeleton width="40%" height={13} />
              <Skeleton width="80%" height={34} radius={8} />
            </View>
          </View>
          <View style={{ paddingHorizontal: 20, marginTop: 18 }}>
            <Skeleton height={42} radius={21} />
          </View>
          <Skeleton width={110} height={18} style={{ marginTop: 28 }} />
          <ActivitySkeleton />
        </View>
      ) : person === null ? (
        <Text style={styles.empty}>This account doesn’t exist, or it’s private.</Text>
      ) : (
        <>
          {/* Header: avatar left, name and counts beside it (same as the You page) */}
          <FadeIn style={styles.header}>
            <Avatar uri={person?.avatar_url} name={name} color={person?.avatar_color} size={92} />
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
              <FollowCounts counts={stats} />
            </View>
          </FadeIn>
          {!!person?.bio && <Text style={styles.bio}>{person.bio}</Text>}
          {isMe ? (
            <ProfileButtons username={username} />
          ) : (
            <View style={styles.follow}>
              <FollowButton profileId={person?.id} always wide tall />
            </View>
          )}

          {/* Their latest photos in a strip */}
          {!locked && posts.some((p) => p.image) && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} style={{ marginTop: 20 }}>
              {posts.filter((p) => p.image).slice(0, 10).map((p) => (
                <Pressable key={p.id} onPress={() => open(p)} accessibilityRole="imagebutton" accessibilityLabel={`Post from ${p.ago} ago`}>
                  <Image source={p.image!} style={styles.stripImg} />
                </Pressable>
              ))}
            </ScrollView>
          )}

          {/* The same sections as your own profile, worked out from their public posts */}
          {!locked && loadedPosts && (
            <>
              {earned.length > 0 && (
                <>
                  <SectionHeader title="Trophy case" right={`${earned.length} earned`} />
                  <Trophies items={earned} />
                </>
              )}
              <WeekLog entries={log} posts={{ kinds, kind, onKind: setKind }} />
              <TriedProducts
                title="Products tried"
                items={tried.map((p) => {
                  const n = posts.filter((x) => x.productIds.includes(p.id)).length;
                  return { ...p, note: p.brand || CATEGORY_LABEL[p.category], used: `In ${n} post${n === 1 ? '' : 's'}` };
                })}
              />
            </>
          )}

          {!isMe && (
            <View style={styles.suggested}>
              <SuggestedPeople onSeeAll={() => router.push('/search')} inset={20} exclude={username} />
            </View>
          )}

          <Text style={styles.section}>Activities</Text>
          {locked ? (
            <View style={styles.emptyCard}>
              <View style={styles.privateIcon}>
                <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={22} tintColor={colors.rose} fallback={null} />
              </View>
              <Text style={styles.privateTitle}>This account is private</Text>
              <Text style={styles.empty}>Follow @{username} to see their activity.</Text>
            </View>
          ) : person && !loadedPosts ? (
            <ActivitySkeleton />
          ) : shown.length === 0 ? (
            <View style={{ paddingVertical: 40 }}>
              <NoPosts />
            </View>
          ) : (
            shown.map((p, i) => (
              <FadeIn key={p.id} delay={Math.min(160 + i * 50, 400)}>
                {/* An activity, like Strava's: who and when, a bold title, its numbers, then the photo edge to edge */}
                <Pressable style={styles.activity} onPress={() => open(p)} accessibilityRole="button" accessibilityLabel={`Post from ${p.ago} ago`}>
                  <View style={styles.activityWho}>
                    <Avatar uri={person?.avatar_url} name={name} color={person?.avatar_color} size={38} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.activityName} numberOfLines={1}>{name}</Text>
                      <Text style={styles.activityDate}>{p.ago} ago</Text>
                    </View>
                  </View>
                  <Text style={styles.activityTitle} numberOfLines={1}>
                    {p.kind === 'progress' ? 'Progress' : kind === 'skincare' ? 'Skincare routine' : 'Makeup look'}
                  </Text>
                  {!!p.caption && <Text style={styles.activityNote} numberOfLines={3}>{p.caption}</Text>}
                  <View style={styles.activityStats}>
                    <ActivityStat label="Products" value={String(p.productIds.length)} />
                  </View>
                  {p.image && <Image source={p.image} style={styles.activityImg} />}
                </Pressable>
              </FadeIn>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

/** Grey cards where the posts will be. */
function ActivitySkeleton() {
  return (
    <View style={{ gap: 12, marginTop: 14 }}>
      {[0, 1, 2].map((i) => <Skeleton key={i} height={120} radius={20} />)}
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
  name: { flexShrink: 1, fontSize: 24, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 },
  summary: { fontSize: 14, color: colors.muted, marginTop: 2 },
  bio: { fontSize: 15, lineHeight: 21, color: colors.ink, marginTop: 14, paddingHorizontal: 20 },
  follow: { marginHorizontal: 20, marginTop: 18 },
  suggested: { marginTop: 20 },
  section: { fontSize: 20, fontWeight: '700', color: colors.ink, marginHorizontal: 20, marginTop: 20, marginBottom: 12 },
  strip: { gap: 6, paddingHorizontal: 20 },
  stripImg: { width: 116, height: 148, borderRadius: 10, borderCurve: 'continuous', backgroundColor: colors.fill },
  activity: { paddingTop: 8, paddingBottom: 28 },
  activityWho: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20 },
  activityName: { fontSize: 14, fontWeight: '600', color: colors.ink },
  activityDate: { fontSize: 12, color: colors.muted, marginTop: 1 },
  activityTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3, color: colors.ink, marginTop: 12, paddingHorizontal: 20 },
  activityNote: { fontSize: 14, lineHeight: 20, color: colors.ink, marginTop: 4, paddingHorizontal: 20 },
  activityImg: { width: '100%', aspectRatio: 1, backgroundColor: colors.fill },
  activityStats: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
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
