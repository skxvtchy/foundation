import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { setPostLike } from '../socialScan';
import { Image } from './CachedImage';
import { useState } from 'react';
import { Alert, ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import { Post } from '../data/feed';
import { Link, router } from 'expo-router';
import { CATEGORY_LABEL, findProduct } from '../data/products';
import { today } from '../dates';
import { PostProduct, usePostProducts } from '../postProducts';
import { AddButton, ProductGrid } from './ProductGrid';
import { useApp } from '../AppDataContext';
import { openUser } from '../openUser';
import { useSocial } from '../SocialContext';
import { createStyles, useTheme } from '../theme';
import { PressableScale } from './Motion';
import { PostMenu } from './PostMenu';
import { ProductThumb } from './ProductThumb';

type Props = {
  post: Post;
  onTry: () => void;
  profileId?: string;
  comments?: number;
  onComments?: () => void;
  /** Tapping the post opens it (with its comments) in a bottom sheet. */
  onOpen?: () => void;
};

/** A feed post: who and when, caption, photo with the products used, and icon actions. */
export function FeedPost({ post, onTry, profileId, comments, onComments, onOpen }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const social = useSocial();
  const { saved: savedIds, toggleSaved, customProducts } = useApp();
  const [liked, setLiked] = useState(false);
  const saved = savedIds.includes(post.id);
  const products = usePostProducts(post.productIds, customProducts);
  const canReport = !!profileId && !!social.me && profileId !== social.me.id;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Pressable onPress={() => openUser(post.user)} style={styles.who} accessibilityRole="link" accessibilityLabel={`@${post.user}`}>
          <View style={[styles.avatar, { backgroundColor: post.avatar }]}>
            <Text style={styles.avatarText}>{post.user[0].toUpperCase()}</Text>
          </View>
          <Text style={styles.user} numberOfLines={1}>{post.user}</Text>
          <Text style={styles.meta}>· {post.ago}</Text>
        </Pressable>
        <PostMenu
          username={post.user}
          saved={saved}
          onView={() => openUser(post.user)}
          onTry={onTry}
          onToggleSave={() => toggleSaved(post.id)}
          onReport={canReport ? (reason) => social.report(profileId!, reason, post.id) : undefined}
          onBlock={
            canReport
              ? () =>
                  Alert.alert(`Block @${post.user}?`, 'You won’t see each other’s profiles, posts or comments, and any follows between you are removed.', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Block',
                      style: 'destructive',
                      onPress: () => social.block(profileId!).catch((e: Error) => Alert.alert('Couldn’t block', e.message)),
                    },
                  ])
              : undefined
          }
        />
      </View>

      <Pressable onPress={onOpen} disabled={!onOpen} accessibilityRole="button" accessibilityLabel="Open post">
        {post.beforeImage && post.image ? <BeforeAfter before={post.beforeImage} after={post.image} /> : null}
        {post.image && !post.beforeImage ? (
          <View>
            <Image source={post.image} style={styles.hero} />
            {products.length > 0 && (
              <View style={styles.heroChip}>
                <SymbolView name={{ ios: 'bag.fill', android: 'shopping_bag', web: 'shopping_bag' }} size={11} tintColor="#fff" />
                <Text style={styles.heroChipText}>{products.length} product{products.length === 1 ? '' : 's'}</Text>
              </View>
            )}
          </View>
        ) : null}
        {/* The products used, as small chips under the photo */}
        {products.length > 0 && (
          <View style={styles.chips}>
            {products.slice(0, 3).map((p) => (
              <View key={p.id} style={styles.chip}>
                <ProductThumb category={p.category} size={20} />
                <Text style={styles.chipText} numberOfLines={1}>{p.name}</Text>
              </View>
            ))}
            {products.length > 3 && (
              <View style={styles.chip}>
                <Text style={[styles.chipText, { color: colors.muted }]}>+{products.length - 3}</Text>
              </View>
            )}
          </View>
        )}
      </Pressable>

      <View style={styles.actions}>
        <Action
          icon={{ ios: liked ? 'heart.fill' : 'heart', android: 'favorite', web: 'favorite' }}
          fallback={liked ? '♥' : '♡'}
          active={liked}
          onPress={() => {
            const next = !liked;
            setLiked(next);
            void setPostLike(post.id, social.me?.id, next);
          }}
          a11y={liked ? 'Unlike' : 'Like'}
        />
        {onComments && (
          <Action
            icon={{ ios: 'bubble.right', android: 'chat_bubble', web: 'chat_bubble' }}
            fallback="Comments"
            label={String(comments ?? 0)}
            onPress={onComments}
            a11y="Comments"
          />
        )}
        <Action icon={{ ios: 'wand.and.stars', android: 'auto_awesome', web: 'auto_awesome' }} fallback="Try" onPress={onTry} a11y="Try this look" />
        <View style={{ flex: 1 }} />
        <Action
          icon={{ ios: saved ? 'bookmark.fill' : 'bookmark', android: saved ? 'bookmark' : 'bookmark_border', web: saved ? 'bookmark' : 'bookmark_border' }}
          fallback={saved ? '★' : '☆'}
          active={saved}
          onPress={() => toggleSaved(post.id)}
          a11y={saved ? 'Remove from saved' : 'Save'}
        />
      </View>
      {!!post.caption && (
        <Pressable onPress={onOpen} disabled={!onOpen}>
          <Text style={styles.caption} numberOfLines={3}>
            <Text style={styles.bold}>{post.user} </Text>
            {post.caption}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/** The full post, shown at the top of its bottom sheet above the comments. */
export function PostDetail({ post, comments, onLeave }: { post: Post; comments?: number; onLeave?: () => void }) {
  const social = useSocial();
  const styles = useStyles();
  const { saved: savedIds, toggleSaved, customProducts, opened, setOpened, saveCustomProduct } = useApp();
  const [liked, setLiked] = useState(false);
  const saved = savedIds.includes(post.id);
  const products = usePostProducts(post.productIds, customProducts);
  const toggleUse = (p: PostProduct) => {
    const using = !!opened[p.id];
    // Full-catalog products are saved on your account first so the rest of the app knows them.
    if (!using && !findProduct(p.id, customProducts)) saveCustomProduct({ id: p.id, name: p.name, brand: p.brand, category: p.category });
    setOpened(p.id, using ? null : today());
  };
  return (
    <View style={styles.detail}>
      <Pressable onPress={() => (onLeave?.(), openUser(post.user))} style={styles.who} accessibilityRole="link">
        <View style={[styles.avatar, { backgroundColor: post.avatar }]}>
          <Text style={styles.avatarText}>{post.user[0].toUpperCase()}</Text>
        </View>
        <Text style={styles.user} numberOfLines={1}>{post.user}</Text>
        <Text style={styles.meta}>· {post.ago}</Text>
      </Pressable>

      {post.beforeImage && post.image ? <BeforeAfter before={post.beforeImage} after={post.image} large /> : null}
      {/* A smaller photo with up to six of the products beside it, in a 2 by 3 grid */}
      {post.image && !post.beforeImage ? (
        <View style={styles.sideRow}>
          <Image source={post.image} style={styles.sidePhoto} />
          {products.length > 0 && (
            <View style={styles.sideGrid}>
              {products.slice(0, 6).map((p, i) => {
                const more = i === 5 && products.length > 6;
                return (
                  <Pressable
                    key={p.id}
                    style={styles.sideCell}
                    onPress={() => {
                      onLeave?.();
                      router.push({ pathname: '/product/[id]', params: { id: p.id } });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={p.name}
                  >
                    {p.image ? <Image source={{ uri: p.image }} style={styles.sideImg} resizeMode="contain" /> : <ProductThumb category={p.category} size={34} />}
                    {more && (
                      <View style={styles.sideMore}>
                        <Text style={styles.sideMoreText}>+{products.length - 5}</Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ) : null}

      <View style={styles.actions}>
        <Action
          icon={{ ios: liked ? 'heart.fill' : 'heart', android: 'favorite', web: 'favorite' }}
          fallback={liked ? '♥' : '♡'}
          active={liked}
          onPress={() => {
            const next = !liked;
            setLiked(next);
            void setPostLike(post.id, social.me?.id, next);
          }}
          a11y={liked ? 'Unlike' : 'Like'}
        />
        <Action icon={{ ios: 'bubble.right', android: 'chat_bubble', web: 'chat_bubble' }} fallback="Comments" label={String(comments ?? 0)} onPress={() => {}} a11y={`${comments ?? 0} comments`} />
        <View style={{ flex: 1 }} />
        <Action
          icon={{ ios: saved ? 'bookmark.fill' : 'bookmark', android: saved ? 'bookmark' : 'bookmark_border', web: saved ? 'bookmark' : 'bookmark_border' }}
          fallback={saved ? '★' : '☆'}
          active={saved}
          onPress={() => toggleSaved(post.id)}
          a11y={saved ? 'Remove from saved' : 'Save'}
        />
      </View>
      {!!post.caption && (
        <Text style={styles.caption}>
          <Text style={styles.bold}>{post.user} </Text>
          {post.caption}
        </Text>
      )}

      {/* Every product used, in the same grid as the Products tab; tap one to open it */}
      {products.length > 0 && (
        <>
          <Text style={styles.detailLabel}>Products used · {products.length}</Text>
          <View style={styles.detailGrid}>
            <ProductGrid
              onPress={(id) => {
                onLeave?.();
                router.push({ pathname: '/product/[id]', params: { id } });
              }}
              items={products.map((p) => ({
                id: p.id,
                name: p.name,
                category: p.category,
                image: p.image,
                meta: p.brand || CATEGORY_LABEL[p.category],
                accessory: <AddButton on={!!opened[p.id]} onPress={() => toggleUse(p)} label={opened[p.id] ? `Stop using ${p.name}` : `Add ${p.name} to what you’re using`} />,
              }))}
            />
          </View>
        </>
      )}
    </View>
  );
}

/** The "…" menu on a post: view profile, try the look, save, and report or block. */
export function PostOptions({ post, profileId, onTry, tint }: { post: Post; profileId?: string; onTry?: () => void; tint?: string }) {
  const social = useSocial();
  const { saved: savedIds, toggleSaved } = useApp();
  const canReport = !!profileId && !!social.me && profileId !== social.me.id;
  return (
    <PostMenu
      tint={tint}
      username={post.user}
      saved={savedIds.includes(post.id)}
      onView={() => openUser(post.user)}
      onTry={onTry ?? (() => router.push('/tryon'))}
      onToggleSave={() => toggleSaved(post.id)}
      onReport={canReport ? (reason) => social.report(profileId!, reason, post.id) : undefined}
      onBlock={
        canReport
          ? () =>
              Alert.alert(`Block @${post.user}?`, 'You won’t see each other’s profiles, posts or comments, and any follows between you are removed.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Block', style: 'destructive', onPress: () => social.block(profileId!).catch((e: Error) => Alert.alert('Couldn’t block', e.message)) },
              ])
          : undefined
      }
    />
  );
}

/** A post as a masonry tile for Explore: its photo, the products used and the caption. Tap to open it. */
export function PostTile({ post, aspect, profileId }: { post: Post; aspect: number; profileId?: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.tile}>
      {/* Tapping opens the post's own page; on iOS 18+ the tile zooms open into it. */}
      <Link href={{ pathname: '/post/[id]', params: { id: post.id } }} asChild>
      <Pressable style={styles.full} accessibilityRole="button" accessibilityLabel={`Open post by ${post.user}`}>
      <Link.AppleZoom>
      <View style={styles.full} collapsable={false}>
      {/* Just the photo, Pinterest style */}
      <View style={styles.tileRow}>
        <View style={{ flex: 1 }}>
          {post.beforeImage && post.image ? (
            <View style={[styles.tileBA, { aspectRatio: aspect }]}>
              <Image source={post.beforeImage} style={styles.tileHalf} />
              <Image source={post.image} style={styles.tileHalf} />
              <Text style={styles.tileTag}>BEFORE · AFTER</Text>
            </View>
          ) : post.image ? (
            <Image source={post.image} style={[styles.tilePhoto, { aspectRatio: aspect }]} />
          ) : (
            <View style={[styles.tilePhoto, styles.tileText, { aspectRatio: aspect + 0.4, backgroundColor: post.avatar }]}>
              <Text style={styles.tileQuote} numberOfLines={6}>{post.caption}</Text>
            </View>
          )}
        </View>
      </View>

      {!!post.caption && !!post.image && <Text style={styles.tileCaption} numberOfLines={2}>{post.caption}</Text>}
      </View>
      </Link.AppleZoom>
      </Pressable>
      </Link>
      {/* Report, block and more, on the photo's top right */}
      <View style={styles.tileMore}>
        <PostOptions post={post} profileId={profileId} tint={colors.ink} />
      </View>

      {/* Who posted, under the photo and title */}
      <View style={styles.tileWho}>
        <Text style={styles.tileUser} numberOfLines={1}>@{post.user}</Text>
        <Text style={styles.tileAgo}>{post.ago}</Text>
      </View>
    </View>
  );
}

function Action({
  icon,
  fallback,
  label,
  active,
  onPress,
  a11y,
}: {
  icon: SymbolViewProps['name'];
  fallback: string;
  label?: string;
  active?: boolean;
  onPress: () => void;
  a11y: string;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const tint = active ? colors.rose : colors.muted;
  return (
    <PressableScale onPress={onPress} hitSlop={8} scaleTo={0.82} style={styles.action} accessibilityRole="button" accessibilityLabel={a11y}>
      <SymbolView name={icon} size={21} tintColor={tint} fallback={<Text style={[styles.fallbackIcon, { color: tint }]}>{fallback}</Text>} />
      {label ? <Text style={styles.actionLabel}>{label}</Text> : null}
    </PressableScale>
  );
}

const useStyles = createStyles((colors) => ({
  baRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  baCell: { flex: 1 },
  baImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: 14, borderCurve: 'continuous', backgroundColor: colors.line },
  baTag: {
    position: 'absolute', left: 8, top: 8, fontSize: 11, fontWeight: '700', color: '#fff', backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 999, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, letterSpacing: 0.3,
  },
  card: {
    paddingTop: 18, paddingBottom: 20,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  user: { fontSize: 15, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  caption: { color: colors.ink, fontSize: 15, lineHeight: 21, marginTop: 10 },
  detailGrid: { marginHorizontal: -16, marginTop: 4 },
  sideRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  sidePhoto: { width: '46%', aspectRatio: 3 / 4, borderRadius: 18, borderCurve: 'continuous', backgroundColor: colors.fill },
  // As tall as the photo: three rows of two.
  sideGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignContent: 'space-between' },
  sideCell: {
    width: '47.5%', height: '31.5%', borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.card, borderWidth: 1,
    borderColor: colors.line, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  sideImg: { width: '80%', height: '80%' },
  sideMore: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  sideMoreText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  tile: { width: '100%' },
  // Same glass circle as the "…" on the post's own page
  tileMore: {
    position: 'absolute', top: 8, right: 8, width: 34, height: 34, borderRadius: 17,
    backgroundColor: colors.glass, alignItems: 'center', justifyContent: 'center',
  },
  full: { width: '100%' },
  tilePhoto: { width: '100%', borderRadius: 20, borderCurve: 'continuous', backgroundColor: colors.fill },
  tileText: { padding: 14, justifyContent: 'flex-end' },
  tileQuote: { color: '#fff', fontSize: 15, fontWeight: '600', lineHeight: 20 },
  tileBA: { width: '100%', flexDirection: 'row', gap: 2, borderRadius: 20, borderCurve: 'continuous', overflow: 'hidden' },
  tileHalf: { flex: 1, height: '100%', backgroundColor: colors.fill },
  tileTag: {
    position: 'absolute', left: 8, bottom: 8, fontSize: 10, fontWeight: '700', color: '#fff', backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 999, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, letterSpacing: 0.3,
  },
  tileCaption: { fontSize: 13, lineHeight: 17, fontWeight: '600', color: colors.ink, marginTop: 7, paddingHorizontal: 4 },
  tileWho: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, paddingHorizontal: 4 },
  tileRow: { flexDirection: 'row', gap: 5 },
  tileUser: { flex: 1, fontSize: 12, fontWeight: '600', color: colors.muted },
  tileAgo: { fontSize: 11, color: colors.tertiary },
  more: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  fallbackIcon: { fontSize: 14, fontWeight: '600' },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  bold: { fontWeight: '600' },
  meta: { color: colors.muted, fontSize: 13 },
  hero: { width: '100%', aspectRatio: 4 / 5, borderRadius: 22, borderCurve: 'continuous', backgroundColor: colors.fill, marginTop: 12 },
  heroChip: {
    position: 'absolute', left: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6,
  },
  heroChipText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '48%', borderRadius: 999, backgroundColor: colors.fill,
    paddingLeft: 4, paddingRight: 10, paddingVertical: 4,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.ink, flexShrink: 1 },
  detail: { marginBottom: 12 },
  detailLabel: { fontSize: 17, fontWeight: '600', color: colors.ink, marginTop: 22, marginBottom: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 14 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionLabel: { fontSize: 13, color: colors.muted, fontWeight: '700' },
}));

/** A progress post's two photos side by side, labelled. */
function BeforeAfter({ before, after, large }: { before: ImageSourcePropType; after: ImageSourcePropType; large?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.baRow, large && { marginTop: 4 }]}>
      <View style={styles.baCell}>
        <Image source={before} style={styles.baImg} />
        <Text style={styles.baTag}>BEFORE</Text>
      </View>
      <View style={styles.baCell}>
        <Image source={after} style={styles.baImg} />
        <Text style={styles.baTag}>AFTER</Text>
      </View>
    </View>
  );
}
