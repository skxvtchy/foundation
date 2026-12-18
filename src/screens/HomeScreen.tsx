import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CommentsSheet } from '../components/CommentsSheet';
import { SuggestedPeople } from '../components/SuggestedPeople';
import { SharedPost, useSocial } from '../SocialContext';
import { FeedPost } from '../components/FeedPost';
import { FEED, Post } from '../data/feed';
import { CATEGORY_LABEL, CustomProduct, findProduct } from '../data/products';
import { addDays, fromKey, today } from '../dates';
import { expiryInfo, expiryLabel } from '../expiry';
import { colors, radius, scriptFont } from '../theme';
import { JournalEntry, productUsage } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  customProducts: CustomProduct[];
  opened: Record<string, string>;
  onOpen: (screen: 'tryon' | 'myproducts') => void;
  onNewEntry: () => void;
  onFindPeople: () => void;
};

const shortDate = (key: string) =>
  key === today() ? 'today' : fromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Products logged in the last 14 days, most-used first. */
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
    caption: r.caption,
    productIds: r.product_ids,
    likes: 0,
    ago,
    score: r.score === null ? null : Number(r.score),
    kind: r.kind,
    profileId: r.author!.id,
  };
}

function activeProducts(entries: JournalEntry[], custom: CustomProduct[]) {
  const since = addDays(today(), -13);
  const recent = entries.filter((e) => e.date >= since);
  return Object.entries(productUsage(recent))
    .map(([id, u]) => ({ id, ...u, product: findProduct(id, custom) }))
    .filter((x) => !!x.product)
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last));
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

export function HomeScreen({ entries, customProducts, opened, onOpen, onNewEntry, onFindPeople }: Props) {
  const active = activeProducts(entries, customProducts);
  const expiring = expiringProducts(opened, customProducts);
  const expiredCount = expiring.filter((x) => x.exp.status === 'expired').length;

  // Feed: posts from people you follow; if you follow none of them yet, everyone's public posts.
  const { me, byUsernames, isFollowing, commentCounts, feedPosts, version } = useSocial();
  const [openPost, setOpenPost] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!me) return;
    let live = true;
    commentCounts(FEED.map((p) => p.id))
      .then((c) => live && setCounts(c))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [me, commentCounts]);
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
  // Real posts from Supabase, shown ahead of the sample ones.
  const [shared, setShared] = useState<Post[]>([]);
  useEffect(() => {
    if (!me) return;
    let live = true;
    feedPosts()
      .then((rows) => live && setShared(rows.filter((r) => r.author).map(toPost)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [me, feedPosts, version]);
  const all = [...shared, ...FEED];
  const idOf = (p: Post) => p.profileId ?? creators[p.user];
  const fromFriends = all.filter((p) => idOf(p) && (isFollowing(idOf(p)!) || idOf(p) === me?.id));
  const feed = fromFriends.length > 0 ? { following: true, posts: fromFriends } : { following: false, posts: all };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.container}>
      <View style={styles.topRow}>
        <Text style={styles.logo}>Baddies</Text>
      </View>

      {/* Beli-style search bar and quick actions */}
      <Pressable style={styles.search} onPress={onFindPeople} accessibilityRole="search" accessibilityLabel="Search members">
        <Text style={styles.searchIcon}>⌕</Text>
        <Text style={styles.searchText}>Search members, looks…</Text>
      </Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        {[
          { label: '✨ Try a look', onPress: () => onOpen('tryon') },
          { label: '📸 Log today', onPress: onNewEntry },
          { label: '👯 Find friends', onPress: onFindPeople },
          { label: '💄 My kit', onPress: () => onOpen('myproducts') },
        ].map((c) => (
          <Pressable key={c.label} onPress={c.onPress} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]} accessibilityRole="button">
            <Text style={styles.chipText}>{c.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Suggested people */}
      <View style={styles.suggested}>
        <SuggestedPeople onSeeAll={onFindPeople} />
      </View>

      {/* Actively using */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Actively using</Text>
        <Text style={styles.sectionMeta}>last 14 days</Text>
      </View>
      {active.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.activeScroll}
          contentContainerStyle={styles.activeRow}
        >
          {active.map(({ id, count, last, product }) => (
            <Pressable key={id} style={styles.activeCard} onPress={() => onOpen('myproducts')}>
              <Text style={styles.activeCat}>{CATEGORY_LABEL[product!.category]}</Text>
              {!!product!.brand && (
                <Text style={styles.activeBrand} numberOfLines={1}>
                  {product!.brand}
                </Text>
              )}
              <Text style={styles.activeName} numberOfLines={2}>
                {product!.name}
              </Text>
              <Text style={styles.activeUse}>
                {count}× · {shortDate(last)}
              </Text>
            </Pressable>
          ))}
          <Pressable style={[styles.activeCard, styles.activeAdd]} onPress={onNewEntry}>
            <Text style={styles.activeAddPlus}>+</Text>
            <Text style={styles.activeAddText}>Log today</Text>
          </Pressable>
        </ScrollView>
      ) : (
        <Pressable style={styles.activeEmpty} onPress={onNewEntry}>
          <Text style={styles.emptyText}>Log what you put on today and your go-to products show up here.</Text>
        </Pressable>
      )}

      {/* Expiry heads-up */}
      {expiring.length > 0 && (
        <Pressable style={styles.expiry} onPress={() => onOpen('myproducts')} accessibilityRole="button">
          <Text style={styles.expiryIcon}>⏳</Text>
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
          <Text style={styles.expiryArrow}>→</Text>
        </Pressable>
      )}

      {/* Try-on banner */}
      <Pressable style={styles.banner} onPress={() => onOpen('tryon')}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>Try a look on your face</Text>
          <Text style={styles.bannerSub}>Upload a selfie, pick a style, see it in seconds.</Text>
        </View>
        <Text style={styles.bannerArrow}>→</Text>
      </Pressable>

      {/* Feed */}
      <Text style={styles.sectionTitle}>{feed.following ? 'From people you follow' : 'Popular on Baddies'}</Text>
      <Text style={[styles.sectionMeta, { marginTop: 2, marginBottom: 14 }]}>
        {feed.following
          ? `${feed.posts.length} post${feed.posts.length === 1 ? '' : 's'} from your friends`
          : 'Follow people to fill your feed with their looks.'}
      </Text>
      {feed.posts.map((p) => (
        <FeedPost
          key={p.id}
          post={p}
          profileId={idOf(p)}
          onTry={() => onOpen('tryon')}
          comments={counts[p.id]}
          onComments={() => setOpenPost(p.id)}
        />
      ))}
      <CommentsSheet
        postId={openPost}
        onClose={() => setOpenPost(null)}
        onCount={(id, n) => setCounts((c) => ({ ...c, [id]: n }))}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48 },
  logo: { fontFamily: scriptFont, fontSize: 40, lineHeight: 64, color: colors.rose, marginBottom: 12 },

  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  suggested: { marginHorizontal: -20, marginBottom: 24 },
  sectionMeta: { fontSize: 13, color: colors.muted },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: 12,
    borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, height: 44, marginBottom: 12,
  },
  searchIcon: { fontSize: 20, color: colors.muted, marginTop: -2 },
  searchText: { fontSize: 15, color: colors.muted },
  chipsScroll: { marginHorizontal: -20, marginBottom: 22 },
  chips: { paddingHorizontal: 20, gap: 8 },
  chip: { backgroundColor: colors.card, borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontSize: 14, fontWeight: '700', color: colors.ink },

  activeScroll: { marginHorizontal: -20, marginBottom: 20 },
  activeRow: { paddingHorizontal: 20, gap: 10 },
  activeCard: {
    width: 150, backgroundColor: colors.card, borderRadius: radius, padding: 14,
    borderWidth: 1, borderColor: colors.line,
  },
  activeCat: { fontSize: 11, fontWeight: '700', color: colors.rose, letterSpacing: 0.8, textTransform: 'uppercase' },
  activeBrand: { fontSize: 13, color: colors.muted, marginTop: 8 },
  activeName: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 2, minHeight: 38 },
  activeUse: { fontSize: 12, color: colors.muted, marginTop: 10, fontWeight: '600' },
  activeAdd: { width: 110, alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: colors.rose },
  activeAddPlus: { fontSize: 28, color: colors.rose, fontWeight: '300' },
  activeAddText: { fontSize: 13, color: colors.rose, fontWeight: '700', marginTop: 2 },
  activeEmpty: {
    backgroundColor: colors.card, borderRadius: radius, padding: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 20,
  },
  emptyText: { fontSize: 13, color: colors.muted, lineHeight: 18 },

  expiry: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.badSoft,
    borderRadius: radius, padding: 14, marginBottom: 12,
  },
  expiryIcon: { fontSize: 22 },
  expiryTitle: { color: colors.bad, fontSize: 15, fontWeight: '800' },
  expirySub: { color: colors.ink, fontSize: 13, marginTop: 2 },
  expiryArrow: { color: colors.bad, fontSize: 20, fontWeight: '700' },

  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.rose,
    borderRadius: radius, padding: 16, marginBottom: 28,
  },
  bannerTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  bannerSub: { color: '#FFE4EC', fontSize: 13, marginTop: 2 },
  bannerArrow: { color: '#fff', fontSize: 22, fontWeight: '700' },
});
