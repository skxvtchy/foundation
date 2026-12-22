import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { FollowButton } from '../components/FollowButton';
import { GlassIconButton } from '../components/GlassIconButton';
import { FollowCounts, ProfileCounts } from '../components/FollowCounts';
import { FadeIn } from '../components/Motion';
import { NoPosts } from '../components/NoPosts';
import { Skeleton } from '../components/Skeleton';
import { SectionHeader, Trophies } from '../components/ProfileCards';
import { ProfileButtons } from '../components/ProfileButtons';
import { ProfileProducts } from '../components/ProfileProducts';
import { GridPhoto, PhotoGrid } from '../components/PhotoGrid';
import { ProfileLayout, ProfileTab } from '../components/ProfileLayout';
import { StreakCard } from '../components/StreakCard';
import { WeekLog } from '../components/WeekLog';
import { trophies } from '../stats';
import { JournalEntry } from '../useAppData';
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
  const [tab, setTab] = useState<ProfileTab>('progress');
  const [picked, setKind] = useState<'skincare' | 'makeup' | null>(null);
  // Opens on whichever kind they post, until you pick one.
  const kind = picked ?? (posts.length > 0 && !posts.some((p) => postKind(p) === 'makeup') ? 'skincare' : 'makeup');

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

  const photos: GridPhoto[] = posts.map((p) => ({
    id: p.id,
    when: `${p.ago} ago`,
    title: p.kind === 'progress' ? 'Progress' : postKind(p) === 'skincare' ? 'Skincare routine' : 'Makeup look',
    image: p.image,
    open: () => open(p),
  }));

  const header = loading ? (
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
    </View>
  ) : person === null ? (
    <Text style={[styles.empty, { paddingVertical: 40 }]}>This account doesn’t exist, or it’s private.</Text>
  ) : (
    <>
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
    </>
  );

  return (
    <ProfileLayout
      title={name}
      onBack={onBack}
      actions={<GlassIconButton icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={40} raised onPress={() => router.push('/search')} accessibilityLabel="Search" />}
      header={header}
      tabs={person === null ? [] : isMe ? ['progress', 'products', 'gallery'] : ['progress', 'products', 'gallery', 'more']}
      tab={tab}
      onTab={setTab}
    >
      {person === null ? null : tab === 'more' ? (
        <View style={styles.suggested}>
          <SuggestedPeople vertical inset={20} exclude={username} />
        </View>
      ) : locked ? (
        <View style={styles.emptyCard}>
          <View style={styles.privateIcon}>
            <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={22} tintColor={colors.rose} fallback={null} />
          </View>
          <Text style={styles.privateTitle}>This account is private</Text>
          <Text style={styles.empty}>Follow @{username} to see their activity.</Text>
        </View>
      ) : loading || (person && !loadedPosts) ? (
        <View style={styles.skeletons}>
          {[0, 1].map((i) => <Skeleton key={i} height={220} radius={20} />)}
        </View>
      ) : tab === 'progress' ? (
        // The same sections as your own profile, worked out from their public posts
        <>
          {earned.length > 0 && (
            <>
              <SectionHeader title="Trophy case" right={`${earned.length} earned`} />
              <Trophies items={earned} />
            </>
          )}
          <WeekLog entries={log} posts={{ kinds, kind, onKind: setKind }} />
          <StreakCard dates={posts.map((p) => p.date)} />
        </>
      ) : tab === 'products' ? (
        <ProfileProducts
          title="Products used"
          empty="Products from their posts show up here."
          items={tried.map((p) => {
            const n = posts.filter((x) => x.productIds.includes(p.id)).length;
            return { ...p, label: `In ${n} post${n === 1 ? '' : 's'}` };
          })}
        />
      ) : photos.some((p) => p.image) ? (
        <PhotoGrid items={photos} />
      ) : (
        <View style={{ paddingVertical: 40 }}>
          <NoPosts />
        </View>
      )}
    </ProfileLayout>
  );
}

const useStyles = createStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, marginTop: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, fontSize: 24, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 },
  summary: { fontSize: 14, color: colors.muted, marginTop: 2 },
  bio: { fontSize: 15, lineHeight: 21, color: colors.ink, marginTop: 14, paddingHorizontal: 20 },
  follow: { marginHorizontal: 20, marginTop: 18 },
  suggested: { paddingTop: 8 },
  skeletons: { gap: 14, marginHorizontal: 20 },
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
