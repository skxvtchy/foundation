import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { CommentsSheet } from '../components/CommentsSheet';
import { GlassIconButton } from '../components/GlassIconButton';
import { FadeIn, PressableScale } from '../components/Motion';
import { NoPosts } from '../components/NoPosts';
import { FeedSkeleton } from '../components/Skeleton';
import { SuggestedList, useSuggested } from '../components/SuggestedPeople';
import { SharedPost, useSocial } from '../SocialContext';
import { PostDetail, PostTile } from '../components/FeedPost';
import { rememberPosts } from '../postCache';
import { Post, postKind, toPost } from '../data/feed';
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
  const { me, isFollowing, commentCounts, feedPosts, version, blockedIds } = useSocial();
  const [openPost, setOpenPost] = useState<string | null>(null);
  // Posts from Supabase, a page at a time as you scroll down.
  // A new post (version bump) starts the list over from the newest.
  const fetchPage = useCallback(
    (offset: number, limit: number) => {
      void version;
      return feedPosts(offset, limit);
    },
    [feedPosts, version],
  );
  const posts = usePaged<SharedPost>(me ? fetchPage : null, (r) => r.id);
  // Pull down on any tab: the newest posts, and new people to follow.
  const [reloads, setReloads] = useState(0);
  const people = useSuggested(reloads);
  const reload = () => {
    posts.refresh();
    setReloads((n) => n + 1);
  };
  const shared = useMemo(() => (posts.items ?? []).filter((r) => r.author).map(toPost), [posts.items]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const countIds = useMemo(() => shared.map((p) => p.id).join(','), [shared]);
  useEffect(() => {
    if (!me) return;
    let live = true;
    commentCounts(countIds.split(',').filter(Boolean))
      .then((c) => live && setCounts((prev) => ({ ...prev, ...c })))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [me, commentCounts, countIds]);
  const all = shared.filter((p) => !blockedIds.has(p.profileId ?? ''));
  const idOf = (p: Post) => p.profileId;
  const fromFriends = all.filter((p) => idOf(p) && isFollowing(idOf(p)!));
  // Following: only what the people you follow post. Skincare and Makeup: everyone's posts of that kind.
  const [tab, setTab] = useState<Tab>(fromFriends.length > 0 ? 'following' : 'makeup');
  const feed = { following: tab === 'following', posts: tab === 'following' ? fromFriends : all.filter((p) => postKind(p) === tab) };
  const loading = !!me && posts.items === null && !posts.error;
  // A post's own page reads from here, so it opens instantly and can show more posts below.
  rememberPosts(feed.posts.map((p) => ({ post: p, profileId: idOf(p) })));

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.container}
      onScroll={(e) => !posts.done && nearEnd(e.nativeEvent) && posts.loadMore()}
      scrollEventThrottle={200}
      refreshControl={<RefreshControl refreshing={posts.refreshing} onRefresh={reload} tintColor={colors.rose} colors={[colors.rose]} />}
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
      {/* Following without posts: a grid of people to follow, signed in or not */}
      {tab === 'following' && feed.posts.length === 0 && (
        <View style={styles.suggested}>
          <SuggestedList found={people} onSeeAll={onFindPeople} vertical />
        </View>
      )}
      {/* Loading: grey tiles where the posts will be */}
      {loading && tab !== 'following' && <FeedSkeleton />}
      {feed.posts.length === 0 && !loading && tab !== 'following' && (
        <View style={styles.emptyFeed}>
          <NoPosts />
        </View>
      )}
      {/* Posts as a staggered two-column masonry; each goes in the shorter column. After every few, a row of people to follow. */}
      {groups(feed.posts).map((group, g) => (
        <View key={g}>
          <View style={styles.masonry}>
            {masonry(group).map((col, c) => (
              <View key={c} style={styles.masonryCol}>
                {col.map(({ post: p, aspect, i }) => (
                  <FadeIn key={p.id} delay={Math.min(i * 40, 400)}>
                    <PostTile post={p} aspect={aspect} profileId={idOf(p)} />
                  </FadeIn>
                ))}
              </View>
            ))}
          </View>
          {(g === 0 || group.length === GROUP) && (
            <View style={styles.between}>
              <SuggestedList found={people} page={g} onSeeAll={onFindPeople} />
            </View>
          )}
        </View>
      ))}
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
  container: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 48 },
  title: { fontSize: 26, fontWeight: '600', color: colors.ink, letterSpacing: -0.5 },
  // Same pill switcher as Home's Skincare / Makeup.
  tabs: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 999, padding: 3, marginBottom: 18 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  tabOn: { backgroundColor: colors.card, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  tabText: { fontSize: 14, color: colors.muted },
  tabTextOn: { color: colors.ink, fontWeight: '500' },
  // Fills what's left of the screen, so the icon and line sit in the middle of it.
  emptyFeed: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 32, paddingBottom: 130 },

  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  suggested: { marginHorizontal: -20, marginBottom: 20 },
  between: { marginHorizontal: -20, marginTop: 26, marginBottom: 12 },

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

/** Posts between two rows of suggested people. */
const GROUP = 6;

function groups(posts: Post[]) {
  const out: Post[][] = [];
  for (let i = 0; i < posts.length; i += GROUP) out.push(posts.slice(i, i + GROUP));
  return out;
}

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
