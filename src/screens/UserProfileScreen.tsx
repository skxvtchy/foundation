import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { FollowButton } from '../components/FollowButton';
import { FollowCounts } from '../components/FollowCounts';
import { GlassIconButton } from '../components/GlassIconButton';
import { NoPosts } from '../components/NoPosts';
import { Activity, ActivityList, PhotoGrid } from '../components/ProfileActivity';
import { cardRadius } from '../components/ProfileCards';
import { OutlineButton, ProfileButtons, ProfileHeader, ProfileLayout, ProfileTab, shareProfile } from '../components/ProfileLayout';
import { Skeleton } from '../components/Skeleton';
import { StreakCard } from '../components/StreakCard';
import { SuggestedPeople } from '../components/SuggestedPeople';
import { WeekLog } from '../components/WeekLog';
import { Post, postKind, toPost } from '../data/feed';
import { isSupabaseConfigured } from '../lib/supabase';
import { rememberPosts } from '../postCache';
import { PublicProfile, useSocial } from '../SocialContext';
import { createStyles, useTheme } from '../theme';

/** postsBy loads at most this many. */
const MAX_POSTS = 60;

/** Someone else's profile, laid out like your own You page. */
export function UserProfileScreen({ username, onBack }: { username: string; onBack: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, byUsernames, counts, isFollowing, postsBy, version } = useSocial();
  const [person, setPerson] = useState<PublicProfile | null | undefined>(undefined);
  const [stats, setStats] = useState<{ followers: number; following: number } | null>(null);
  const [loadedPosts, setPosts] = useState<Post[] | null>(null);
  const posts = loadedPosts ?? [];
  const [tab, setTab] = useState<ProfileTab>('progress');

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
  const open = (p: Post) => {
    rememberPosts(posts.map((x) => ({ post: x, profileId: x.profileId })));
    router.push({ pathname: '/post/[id]', params: { id: p.id } });
  };

  const n = posts.length;
  const activities: Activity[] = posts.map((p) => ({
    id: p.id,
    when: `${p.ago} ago`,
    title: p.kind === 'progress' ? 'Progress' : postKind(p) === 'skincare' ? 'Skincare routine' : 'Makeup look',
    note: p.caption,
    stats: [['Products', String(p.productIds.length)]],
    image: p.image,
    open: () => open(p),
  }));
  /** The week's third number: how many different products they posted. */
  const weekProducts = (kind: 'skincare' | 'makeup', start: string, end: string): [string, string] => [
    'Products',
    String(new Set(posts.filter((p) => postKind(p) === kind && p.date >= start && p.date <= end).flatMap((p) => p.productIds)).size),
  ];
  const search = <GlassIconButton icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={40} raised onPress={() => router.push('/search')} accessibilityLabel="Search" />;

  const header = loading ? (
    <View accessibilityLabel="Loading profile" accessible style={styles.loading}>
      <View style={styles.loadingWho}>
        <Skeleton width={68} height={68} radius={34} />
        <View style={{ flex: 1, gap: 9 }}>
          <Skeleton width="62%" height={22} radius={8} />
          <Skeleton width="40%" height={13} />
        </View>
      </View>
      <Skeleton width={170} height={18} radius={6} />
      <Skeleton height={40} radius={20} />
    </View>
  ) : person === null ? (
    <Text style={[styles.empty, { paddingVertical: 40 }]}>This account doesn’t exist, or it’s private.</Text>
  ) : (
    <>
      <ProfileHeader
        uri={person?.avatar_url}
        name={name}
        color={person?.avatar_color}
        username={username}
        activities={locked || !loadedPosts ? undefined : `${n}${n === MAX_POSTS ? '+' : ''} ${n === 1 ? 'activity' : 'activities'}`}
        bio={person?.bio}
        isPrivate={!!person && !person.is_public}
      />
      <FollowCounts counts={stats} />
      <ProfileButtons>
        {isMe ? (
          <OutlineButton label="Edit profile" onPress={() => router.push('/edit-profile')} />
        ) : (
          <FollowButton profileId={person?.id} always style={styles.follow} />
        )}
        <OutlineButton label="Share profile" onPress={() => shareProfile(username, isMe)} />
      </ProfileButtons>
    </>
  );

  return (
    <ProfileLayout
      title={name}
      onBack={onBack}
      actions={search}
      header={header}
      tabs={person === null ? [] : isMe ? ['progress', 'activities', 'gallery'] : ['progress', 'activities', 'gallery', 'more']}
      tab={tab}
      onTab={setTab}
    >
      {person === null ? null : tab === 'more' ? (
        <View style={styles.suggested}>
          <SuggestedPeople vertical inset={16} exclude={username} />
        </View>
      ) : locked ? (
        <View style={styles.lockedCard}>
          <View style={styles.privateIcon}>
            <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={22} tintColor={colors.rose} fallback={null} />
          </View>
          <Text style={styles.privateTitle}>This account is private</Text>
          <Text style={styles.empty}>Follow @{username} to see their activity.</Text>
        </View>
      ) : loading || (person && !loadedPosts) ? (
        <View style={styles.skeletons}>
          {[0, 1].map((i) => <Skeleton key={i} height={220} radius={cardRadius} />)}
        </View>
      ) : tab === 'progress' ? (
        <>
          <WeekLog logs={posts.map((p) => ({ date: p.date, kind: postKind(p), photo: !!p.image }))} extra={weekProducts} />
          <StreakCard dates={posts.map((p) => p.date)} />
        </>
      ) : (tab === 'gallery' ? !posts.some((p) => p.image) : n === 0) ? (
        <View style={{ paddingVertical: 40 }}>
          <NoPosts />
        </View>
      ) : tab === 'gallery' ? (
        <PhotoGrid items={activities} />
      ) : (
        <ActivityList items={activities} name={name} uri={person?.avatar_url} color={person?.avatar_color} />
      )}
    </ProfileLayout>
  );
}

const useStyles = createStyles((colors) => ({
  loading: { gap: 18, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 },
  loadingWho: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  skeletons: { gap: 14, marginHorizontal: 16 },
  follow: { flex: 1, paddingHorizontal: 0, minHeight: 40, justifyContent: 'center' },
  suggested: { paddingTop: 8 },
  lockedCard: {
    alignItems: 'center', gap: 6, marginHorizontal: 16, paddingVertical: 28, paddingHorizontal: 16,
    backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous',
  },
  privateIcon: {
    width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.roseSoft, marginBottom: 6,
  },
  privateTitle: { fontSize: 17, fontWeight: '600', color: colors.ink },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center', paddingHorizontal: 20 },
}));
