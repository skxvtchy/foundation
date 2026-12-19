import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { CommentsSheet } from '../components/CommentsSheet';
import { GlassIconButton } from '../components/GlassIconButton';
import { FadeIn, PressableScale } from '../components/Motion';
import { SuggestedPeople } from '../components/SuggestedPeople';
import { SharedPost, useSocial } from '../SocialContext';
import { PostDetail, PostTile } from '../components/FeedPost';
import { rememberPosts } from '../postCache';
import { FEED, Post, postKind } from '../data/feed';
import { CustomProduct, findProduct } from '../data/products';
import { expiryInfo, expiryLabel } from '../expiry';
import { nearEnd, usePaged } from '../paging';
import { radius, createStyles, useTheme } from '../theme';
import { JournalEntry } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  customProducts: CustomProduct[];
  opened: Record<string, string>;
  onOpen: (screen: 'tryon' | 'myproducts') => void;
  onNewEntry: () => void;
  onFindPeople: () => void;
  onSearch: () => void;
};

/** A Supabase post in the shape the feed cards use. */
function toPost(r: SharedPost): Post {
  const mins = Math.max(1, Math.round((Date.now() - new Date(r.created_at).getTime()) / 60000));
  const ago = mins < 60 ? `${mins}m` : mins < 1440 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;
  return {
    id: r.id,
    user: r.author!.username,
    avatar: r.author!.avatar_color,
    lookId: '',
    image: r.photo_url ? { uri: r.photo_url } : undefined,
    beforeImage: r.before_url ? { uri: r.before_url } : undefined,
    caption: r.caption,
    productIds: r.product_ids,
    likes: 0,
    ago,
    kind: r.kind,
    profileId: r.author!.id,
  };
}

/** Tracked products that are expired or about to be, soonest first. */
function expiringProducts(opened: Record<string, string>, custom: CustomProduct[]) {
  return Object.entries(opened)
    .map(([id, date]) => {
      const product = findProduct(id, custom);
      return product && { id, product, exp: expiryInfo(date, product.category) };
    })
    .filter((x) => !!x && x.exp.status !== 'fresh')
    .map((x) => x!)
    .sort((a, b) => a.exp.daysLeft - b.exp.daysLeft);
}

export function HomeScreen({ entries, customProducts, opened, onOpen, onNewEntry, onFindPeople, onSearch }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const expiring = expiringProducts(opened, customProducts);
  const expiredCount = expiring.filter((x) => x.exp.status === 'expired').length;

  // Feed: posts from people you follow; if you follow none of them yet, everyone's public posts.
  const { me, byUsernames, isFollowing, followingIds, commentCounts, feedPosts, version, blockedIds } = useSocial();
  const [openPost, setOpenPost] = useState<string | null>(null);
  // Real posts from Supabase, shown ahead of the sample ones: a page at a time as you scroll down.
  // A new post (version bump) starts the list over from the newest.
  const fetchPage = useCallback(
    (offset: number, limit: number) => {
      void version;
      return feedPosts(offset, limit);
    },
    [feedPosts, version],
  );
  const posts = usePaged<SharedPost>(me ? fetchPage : null, (r) => r.id);
  const shared = useMemo(() => (posts.items ?? []).filter((r) => r.author).map(toPost), [posts.items]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const countIds = useMemo(() => [...shared.map((p) => p.id), ...FEED.map((p) => p.id)].join(','), [shared]);
  useEffect(() => {
    if (!me) return;
    let live = true;
    commentCounts(countIds.split(','))
      .then((c) => live && setCounts((prev) => ({ ...prev, ...c })))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [me, commentCounts, countIds]);
  const [creators, setCreators] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!me) return;
    let live = true;
    byUsernames([...new Set(FEED.map((p) => p.user))])
      .then((found) => live && setCreators(Object.fromEntries(Object.values(found).map((c) => [c.username, c.id]))))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [me, byUsernames]);
  // The sample posts come after the real ones, so they wait until every page of real posts is in.
  const samples = !me || posts.done || posts.error ? FEED : [];
  const all = [...shared, ...samples].filter((p) => !blockedIds.has(p.profileId ?? creators[p.user] ?? ''));
  const idOf = (p: Post) => p.profileId ?? creators[p.user];
  const fromFriends = all.filter((p) => idOf(p) && isFollowing(idOf(p)!));
  // Following: only what the people you follow post. Skincare and Makeup: everyone's posts of that kind.
  const [tab, setTab] = useState<Tab>(fromFriends.length > 0 ? 'following' : 'makeup');
  const feed = { following: tab === 'following', posts: tab === 'following' ? fromFriends : all.filter((p) => postKind(p) === tab) };
  // A post's own page reads from here, so it opens instantly and can show more posts below.
  rememberPosts(feed.posts.map((p) => ({ post: p, profileId: idOf(p) })));

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.container}
      onScroll={(e) => !posts.done && nearEnd(e.nativeEvent) && posts.loadMore()}
      scrollEventThrottle={200}
    >
      <View style={styles.topRow}>
        <Text style={styles.title}>Explore</Text>
        <GlassIconButton
          icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
          onPress={onSearch}
          accessibilityLabel="Search people"
        />
      </View>

      {/* Expiry heads-up */}
      {expiring.length > 0 && (
        <PressableScale style={styles.expiry} scaleTo={0.98} onPress={() => onOpen('myproducts')} accessibilityRole="button">
          <View style={styles.expiryIcon}>
            <SymbolView name={{ ios: 'hourglass', android: 'hourglass_bottom', web: 'hourglass_bottom' }} size={18} tintColor={colors.bad} fallback={null} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.expiryTitle}>
              {expiredCount > 0
                ? `${expiredCount} product${expiredCount === 1 ? ' has' : 's have'} expired`
                : `${expiring.length} product${expiring.length === 1 ? '' : 's'} expiring soon`}
            </Text>
            <Text style={styles.expirySub} numberOfLines={1}>
              {expiring[0].product.name} · {expiryLabel(expiring[0].exp).toLowerCase()}
              {expiring.length > 1 ? ` · +${expiring.length - 1} more` : ''}
            </Text>
          </View>
          <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} weight="semibold" tintColor={colors.bad} fallback={<Text style={styles.expiryArrow}>›</Text>} />
        </PressableScale>
      )}

      {/* Feed: fixed tabs, like the Products page */}
      <View style={styles.tabs}>
        {(['following', 'skincare', 'makeup'] as const).map((t) => (
          <Pressable key={t} style={[styles.tab, tab === t && styles.tabOn]} onPress={() => setTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}>
            <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>{TAB_LABEL[t]}</Text>
          </Pressable>
        ))}
      </View>
      {/* Following: people to follow, only until you follow someone */}
      {tab === 'following' && followingIds.size === 0 && (
        <View style={styles.suggested}>
          <SuggestedPeople onSeeAll={onFindPeople} vertical />
        </View>
      )}
      {feed.posts.length === 0 && (!me || posts.items !== null) && (
        <View style={styles.emptyFeed}>
          <Text style={styles.emptyTitle}>No posts yet</Text>
          <Text style={styles.emptyText}>
            {tab !== 'following'
              ? `No ${tab} posts yet. Share one from the + button.`
              : followingIds.size === 0
                ? 'Follow people above and their makeup and skincare posts show up here.'
                : 'Nobody you follow has posted yet. Their makeup and skincare posts show up here.'}
          </Text>
        </View>
      )}
      {/* Posts as a staggered two-column masonry; each goes in the shorter column */}
      <View style={styles.masonry}>
        {masonry(feed.posts).map((col, c) => (
          <View key={c} style={styles.masonryCol}>
            {col.map(({ post: p, aspect, i }) => (
              <FadeIn key={p.id} delay={Math.min(i * 40, 400)}>
                <PostTile post={p} aspect={aspect} profileId={idOf(p)} />
              </FadeIn>
            ))}
          </View>
        ))}
      </View>
      <CommentsSheet
        postId={openPost}
        title="Post"
        header={(() => {
          const p = all.find((x) => x.id === openPost);
          return p ? <PostDetail post={p} comments={counts[p.id]} onLeave={() => setOpenPost(null)} /> : undefined;
        })()}
        onClose={() => setOpenPost(null)}
        onCount={(id, n) => setCounts((c) => ({ ...c, [id]: n }))}
      />
    </ScrollView>
  );
}

type Tab = 'following' | 'skincare' | 'makeup';
const TAB_LABEL: Record<Tab, string> = { following: 'Following', skincare: 'Skincare', makeup: 'Makeup' };

const useStyles = createStyles((colors) => ({
  // Pinterest-like: tight gutters, nearly edge to edge.
  masonry: { flexDirection: 'row', gap: 8, marginTop: 14, marginHorizontal: -12 },
  masonryCol: { flex: 1, gap: 18 },
  container: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 48 },
  title: { fontSize: 26, fontWeight: '600', color: colors.ink, letterSpacing: -0.5 },
  // Same pill switcher as Home's Skincare / Makeup.
  tabs: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 999, padding: 3, marginBottom: 18 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  tabOn: { backgroundColor: colors.card, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  tabText: { fontSize: 14, color: colors.muted },
  tabTextOn: { color: colors.ink, fontWeight: '500' },
  emptyFeed: { alignItems: 'center', paddingVertical: 32, gap: 6 },
  emptyTitle: { fontSize: 17, color: colors.ink },

  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  suggested: { marginHorizontal: -20, marginBottom: 20 },

  emptyText: { fontSize: 13, color: colors.muted, lineHeight: 18, textAlign: 'center' },

  expiry: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.badSoft,
    borderRadius: radius, borderCurve: 'continuous', paddingVertical: 14, paddingHorizontal: 16, marginBottom: 12,
  },
  expiryIcon: {
    width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card,
  },
  expiryTitle: { color: colors.bad, fontSize: 15, fontWeight: '600' },
  expirySub: { color: colors.ink, fontSize: 13, marginTop: 2 },
  expiryArrow: { color: colors.bad, fontSize: 20, fontWeight: '700' },

}));

// Photo shapes, cycled, so tiles have different heights (width / height).
const ASPECTS = [4 / 5, 1, 3 / 4, 5 / 6, 2 / 3];

/** Splits posts into two columns, adding each to whichever is shorter so far. */
function masonry(posts: Post[]) {
  const cols: { post: Post; aspect: number; i: number }[][] = [[], []];
  const used = [0, 0];
  posts.forEach((post, i) => {
    const aspect = ASPECTS[i % ASPECTS.length];
    const c = used[0] <= used[1] ? 0 : 1;
    cols[c].push({ post, aspect, i });
    used[c] += 1 / aspect + 0.45; // photo height (per unit width) plus the text below it
  });
  return cols;
}
