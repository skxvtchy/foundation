import { Link, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { useApp } from '../../AppDataContext';
import { Image } from '../../components/CachedImage';
import { PostComments, PostCommentsHandle } from '../../components/PostComments';
import { PostOptions } from '../../components/FeedPost';
import { FollowButton } from '../../components/FollowButton';
import { GlassCircle, GlassIconButton } from '../../components/GlassIconButton';
import { PressableScale } from '../../components/Motion';
import { AddButton, ProductGrid } from '../../components/ProductGrid';
import { MEMBERS } from '../../data/leaderboard';
import { CATEGORY_LABEL, findProduct } from '../../data/products';
import { today } from '../../dates';
import { openUser } from '../../openUser';
import { cachedPost } from '../../postCache';
import { PostProduct, usePostProducts } from '../../postProducts';
import { setPostLike } from '../../socialScan';
import { useSocial } from '../../SocialContext';
import { createStyles, useTheme } from '../../theme';


/** One post on its own page, like a pin: the big photo, who made it, and the products used. */
export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const social = useSocial();
  const { customProducts, opened, setOpened, saveCustomProduct, saved: savedIds, toggleSaved } = useApp();
  const entry = cachedPost(id ?? '');
  const products = usePostProducts(entry?.post.productIds ?? [], customProducts);
  const [liked, setLiked] = useState(false);
  const commentsRef = useRef<PostCommentsHandle>(null);
  const [count, setCount] = useState<number | undefined>(undefined);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!entry) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 8, paddingHorizontal: 16 }]}>
        <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={close} accessibilityLabel="Back" />
        <Text style={styles.missing}>This post isn’t available any more.</Text>
      </View>
    );
  }
  const { post, profileId } = entry;
  const saved = savedIds.includes(post.id);
  /** Shown beside the time when the poster has a streak going. */
  const streak = MEMBERS.find((m) => m.user === post.user)?.streak ?? 0;
  const toggleUse = (p: PostProduct) => {
    const using = !!opened[p.id];
    if (!using && !findProduct(p.id, customProducts)) saveCustomProduct({ id: p.id, name: p.name, brand: p.brand, category: p.category, imageUrl: p.image });
    setOpened(p.id, using ? null : today());
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        {/* The photo, big, with rounded corners; on iOS 18+ the tile zooms into it */}
        <View style={[styles.heroWrap, { paddingTop: insets.top + 6 }]}>
          <Link.AppleZoomTarget>
            <View style={styles.hero}>
              {post.beforeImage && post.image ? (
                <View style={styles.ba}>
                  <Image source={post.beforeImage} style={styles.baHalf} />
                  <Image source={post.image} style={styles.baHalf} />
                </View>
              ) : post.image ? (
                <Image source={post.image} style={styles.heroImg} />
              ) : (
                <View style={[styles.heroText, { backgroundColor: post.avatar }]}>
                  <Text style={styles.heroQuote}>{post.caption}</Text>
                </View>
              )}
            </View>
          </Link.AppleZoomTarget>
        </View>

        {/* Actions, Pinterest-style: icons on the left, Save on the right */}
        <View style={styles.actions}>
          <Pressable
            onPress={() => {
              const next = !liked;
              setLiked(next);
              void setPostLike(post.id, social.me?.id, next);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={liked ? 'Unlike' : 'Like'}
          >
            <SymbolView name={{ ios: liked ? 'heart.fill' : 'heart', android: 'favorite', web: 'favorite' }} size={24} tintColor={liked ? colors.rose : colors.ink} />
          </Pressable>
          <Pressable onPress={() => commentsRef.current?.focus()} hitSlop={8} style={styles.actionRow} accessibilityRole="button" accessibilityLabel="Comments">
            <SymbolView name={{ ios: 'message', android: 'mode_comment', web: 'chat_bubble' }} size={23} tintColor={colors.ink} />
            {!!count && <Text style={styles.actionCount}>{count}</Text>}
          </Pressable>
          <Pressable
            onPress={() => Share.share({ message: `${post.caption ? `${post.caption} — ` : ''}@${post.user} on Baddies` })}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Share"
          >
            <SymbolView name={{ ios: 'paperplane', android: 'send', web: 'send' }} size={23} tintColor={colors.ink} />
          </Pressable>
          <View style={{ flex: 1 }} />
          <PressableScale style={[styles.save, saved && styles.saved]} onPress={() => toggleSaved(post.id)} accessibilityRole="button">
            <Text style={[styles.saveText, saved && { color: colors.ink }]}>{saved ? 'Saved' : 'Save'}</Text>
          </PressableScale>
        </View>

        <View style={styles.body}>
          <Pressable onPress={() => openUser(post.user)} style={styles.who} accessibilityRole="link">
            <View style={[styles.avatar, { backgroundColor: post.avatar }]}>
              <Text style={styles.avatarText}>{post.user[0].toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.user} numberOfLines={1}>@{post.user}</Text>
              <View style={styles.metaRow}>
                <Text style={styles.ago}>{post.ago}</Text>
                {streak > 0 && (
                  <>
                    <Text style={styles.ago}>·</Text>
                    <SymbolView name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }} size={11} tintColor={colors.rose} fallback={null} />
                    <Text style={styles.ago}>{streak}-day streak</Text>
                  </>
                )}
              </View>
            </View>
            <FollowButton profileId={profileId} compact />
          </Pressable>
          {!!post.caption && !!post.image && <Text style={styles.caption}>{post.caption}</Text>}
        </View>

        {products.length > 0 && (
          <>
            <Text style={styles.section}>Products · {products.length}</Text>
            <ProductGrid
              onPress={(pid) => router.push({ pathname: '/product/[id]', params: { id: pid } })}
              items={products.map((p) => ({
                id: p.id,
                name: p.name,
                category: p.category,
                image: p.image,
                meta: p.brand || CATEGORY_LABEL[p.category],
                accessory: (
                  <AddButton on={!!opened[p.id]} onPress={() => toggleUse(p)} label={opened[p.id] ? `Stop using ${p.name}` : `Add ${p.name} to what you’re using`} />
                ),
              }))}
            />
          </>
        )}

        <PostComments ref={commentsRef} postId={post.id} onCount={setCount} />
      </ScrollView>

      {/* Back and ••• stay pinned to the top of the screen while the post scrolls under them. */}
      <View style={[styles.heroBar, { top: insets.top + 18 }]}>
        <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={close} accessibilityLabel="Back" />
        {/* Report, block and more, opposite the back button */}
        <GlassCircle>
          <PostOptions post={post} profileId={profileId} tint={colors.ink} />
        </GlassCircle>
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  missing: { fontSize: 16, color: colors.muted, textAlign: 'center', marginTop: 80 },
  heroWrap: { paddingHorizontal: 10 },
  hero: { borderRadius: 30, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill },
  heroImg: { width: '100%', aspectRatio: 4 / 5 },
  heroText: { width: '100%', aspectRatio: 1, padding: 24, justifyContent: 'flex-end' },
  heroQuote: { color: '#fff', fontSize: 24, fontWeight: '600', lineHeight: 30 },
  ba: { flexDirection: 'row', gap: 2, aspectRatio: 4 / 3 },
  baHalf: { flex: 1, height: '100%' },
  heroBar: { position: 'absolute', left: 22, right: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 22, paddingHorizontal: 20, paddingTop: 14 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionCount: { fontSize: 15, fontWeight: '600', color: colors.ink },
  save: { backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12 },
  saved: { backgroundColor: colors.fill },
  saveText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  body: { paddingHorizontal: 20, paddingTop: 14 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  user: { fontSize: 15, fontWeight: '700', color: colors.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  ago: { fontSize: 12, color: colors.muted },
  caption: { fontSize: 16, lineHeight: 23, color: colors.ink, marginTop: 12 },
  section: { fontSize: 20, fontWeight: '600', color: colors.ink, paddingHorizontal: 20, marginTop: 28, marginBottom: 12 },
}));
