import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Post } from '../data/feed';
import { LOOKS } from '../data/looks';
import { PRODUCTS } from '../data/products';
import { colors, radius } from '../theme';

import { openUser } from '../openUser';
import { FollowButton } from './FollowButton';

type Props = { post: Post; onTry: () => void; profileId?: string; comments?: number; onComments?: () => void };

export function FeedPost({ post, onTry, profileId, comments, onComments }: Props) {
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const look = LOOKS.find((l) => l.id === post.lookId);
  const products = post.productIds
    .map((id) => PRODUCTS.find((p) => p.id === id))
    .filter((p) => !!p);

  return (
    <View style={styles.post}>
      <View style={styles.head}>
        <Pressable onPress={() => openUser(post.user)} style={styles.headLink} accessibilityRole="link" accessibilityLabel={`@${post.user}`}>
        <View style={[styles.avatar, { backgroundColor: post.avatar }]}>
          <Text style={styles.avatarText}>{post.user[0].toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.user}>{post.user}</Text>
          <Text style={styles.meta}>
            {look ? `${look.name} · ` : ''}
            {post.ago}
          </Text>
        </View>
        </Pressable>
        <FollowButton profileId={profileId} compact />
      </View>

      <View style={styles.photoWrap}>
        <Image source={post.image} style={styles.photo} />
        {look && (
          <View style={styles.lookTag}>
            <Text style={styles.lookTagText}>
              {look.emoji} {look.name}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.actions}>
        <Pressable onPress={() => setLiked((v) => !v)} hitSlop={8} accessibilityLabel={liked ? 'Unlike' : 'Like'}>
          <Text style={styles.action}>{liked ? '♥' : '♡'}</Text>
        </Pressable>
        <Text style={styles.likes}>{(post.likes + (liked ? 1 : 0)).toLocaleString()}</Text>
        {onComments && (
          <Pressable onPress={onComments} hitSlop={8} style={styles.commentBtn} accessibilityLabel="Comments">
            <Text style={styles.commentIcon}>💬</Text>
            <Text style={styles.likes}>{comments ?? 0}</Text>
          </Pressable>
        )}
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => setSaved((v) => !v)} hitSlop={8}>
          <Text style={[styles.save, saved && styles.saveOn]}>{saved ? 'Saved' : 'Save'}</Text>
        </Pressable>
        <Pressable onPress={onTry} style={styles.tryBtn}>
          <Text style={styles.tryText}>Try this look</Text>
        </Pressable>
      </View>

      <Text style={styles.caption}>
        <Text style={styles.user}>{post.user} </Text>
        {post.caption}
      </Text>

      {products.length > 0 && (
        <View style={styles.products}>
          {products.map((p) => (
            <View key={p!.id} style={styles.chip}>
              <Text style={styles.chipText} numberOfLines={1}>
                {p!.brand} {p!.name}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  commentBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 14 },
  commentIcon: { fontSize: 18 },
  post: { marginBottom: 28 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  user: { fontWeight: '700', color: colors.ink, fontSize: 14 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 1 },
  photoWrap: { borderRadius: radius, overflow: 'hidden', backgroundColor: colors.line },
  photo: { width: '100%', aspectRatio: 3 / 4 },
  lookTag: {
    position: 'absolute', left: 12, bottom: 12, backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6,
  },
  lookTagText: { fontWeight: '700', color: colors.ink, fontSize: 13 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  action: { fontSize: 26, color: colors.rose, lineHeight: 30 },
  likes: { fontWeight: '700', color: colors.ink, fontSize: 14 },
  save: { fontWeight: '700', color: colors.muted, fontSize: 14, marginRight: 8 },
  saveOn: { color: colors.ink },
  tryBtn: { backgroundColor: colors.ink, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  tryText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  caption: { color: colors.ink, fontSize: 14, lineHeight: 20, marginTop: 8 },
  products: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, maxWidth: '100%' },
  chipText: { fontSize: 12, color: colors.muted, fontWeight: '600' },
});
