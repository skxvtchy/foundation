import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Post } from '../data/feed';
import { PRODUCTS } from '../data/products';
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
  const social = useSocial();
  const { saved: savedIds, toggleSaved } = useApp();
  const [liked, setLiked] = useState(false);
  const saved = savedIds.includes(post.id);
  const products = post.productIds.map((id) => PRODUCTS.find((p) => p.id === id)).filter((p) => !!p);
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
        {!!post.caption && (
          <Text style={styles.caption} numberOfLines={2}>
            {post.caption}
          </Text>
        )}
        <View style={styles.media}>
          {post.image && <Image source={post.image} style={styles.photo} />}
          <View style={styles.thumbs}>
            {products.slice(0, 3).map((p) => (
              <View key={p.id} style={styles.thumbRow}>
                <ProductThumb category={p.category} size={28} />
                <Text style={styles.thumbName} numberOfLines={1}>
                  {p.name}
                </Text>
              </View>
            ))}
            {products.length > 3 && <Text style={styles.more}>+{products.length - 3} more</Text>}
          </View>
        </View>
      </Pressable>

      <View style={styles.actions}>
        <Action
          icon={{ ios: liked ? 'heart.fill' : 'heart', android: 'favorite', web: 'favorite' }}
          fallback={liked ? '♥' : '♡'}
          active={liked}
          onPress={() => setLiked((v) => !v)}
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
    </View>
  );
}

/** The full post, shown at the top of its bottom sheet above the comments. */
export function PostDetail({ post, comments, onLeave }: { post: Post; comments?: number; onLeave?: () => void }) {
  const styles = useStyles();
  const { saved: savedIds, toggleSaved } = useApp();
  const [liked, setLiked] = useState(false);
  const saved = savedIds.includes(post.id);
  const products = post.productIds.map((id) => PRODUCTS.find((p) => p.id === id)).filter((p) => !!p);
  return (
    <View style={styles.detail}>
      <Pressable onPress={() => (onLeave?.(), openUser(post.user))} style={styles.who} accessibilityRole="link">
        <View style={[styles.avatar, { backgroundColor: post.avatar }]}>
          <Text style={styles.avatarText}>{post.user[0].toUpperCase()}</Text>
        </View>
        <Text style={styles.user} numberOfLines={1}>{post.user}</Text>
        <Text style={styles.meta}>· {post.ago}</Text>
      </Pressable>

      {/* Photo on the left, the products used on the right */}
      <View style={styles.detailMedia}>
        {post.image ? <Image source={post.image} style={styles.detailPhoto} /> : <View style={styles.detailPhoto} />}
        <View style={styles.detailProducts}>
          <Text style={styles.detailLabel}>Products used</Text>
          {products.length === 0 && <Text style={styles.meta}>None listed</Text>}
          {products.map((p) => (
            <View key={p.id} style={styles.thumbRow}>
              <ProductThumb category={p.category} size={30} />
              <View style={{ flex: 1 }}>
                <Text style={styles.detailBrand} numberOfLines={1}>{p.brand}</Text>
                <Text style={styles.detailProduct} numberOfLines={2}>{p.name}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {!!post.caption && <Text style={styles.detailCaption}>{post.caption}</Text>}

      <View style={styles.actions}>
        <Action
          icon={{ ios: liked ? 'heart.fill' : 'heart', android: 'favorite', web: 'favorite' }}
          fallback={liked ? '♥' : '♡'}
          active={liked}
          onPress={() => setLiked((v) => !v)}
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
  card: {
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  user: { fontSize: 15, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  caption: { color: colors.ink, fontSize: 15, lineHeight: 21, marginTop: 10 },
  more: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  fallbackIcon: { fontSize: 14, fontWeight: '600' },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  line: { fontSize: 15, color: colors.ink, lineHeight: 20 },
  bold: { fontWeight: '800' },
  meta: { color: colors.muted, fontSize: 13 },
  media: { flexDirection: 'row', gap: 12, marginTop: 12 },
  photo: { width: 120, height: 150, borderRadius: 14, borderCurve: 'continuous', backgroundColor: colors.line },
  thumbs: { flex: 1, gap: 8, justifyContent: 'center' },
  thumbRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thumbName: { flex: 1, fontSize: 12, color: colors.muted, fontWeight: '600' },
  detail: { marginBottom: 12 },
  detailMedia: { flexDirection: 'row', gap: 14, marginTop: 12 },
  detailPhoto: { width: 150, height: 200, borderRadius: 14, borderCurve: 'continuous', backgroundColor: colors.line },
  detailProducts: { flex: 1, gap: 10 },
  detailLabel: { fontSize: 13, fontWeight: '800', color: colors.ink },
  detailBrand: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  detailCaption: { fontSize: 15, color: colors.ink, lineHeight: 21, marginTop: 12 },
  detailProduct: { fontSize: 13, color: colors.ink, fontWeight: '700' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 14 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionLabel: { fontSize: 13, color: colors.muted, fontWeight: '700' },
}));
