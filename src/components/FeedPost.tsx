import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Post } from '../data/feed';
import { LOOKS } from '../data/looks';
import { PRODUCTS } from '../data/products';
import { openUser } from '../openUser';
import { reportFlow } from '../reportFlow';
import { useSocial } from '../SocialContext';
import { colors, radius } from '../theme';
import { FollowButton } from './FollowButton';
import { ProductThumb } from './ProductThumb';

type Props = { post: Post; onTry: () => void; profileId?: string; comments?: number; onComments?: () => void };

/** The poster's score for the look, 0–10 (sample data until scores are stored). */
export const postScore = (post: Post) =>
  post.score !== undefined ? post.score : Math.min(10, 6.8 + ((post.likes * 7) % 33) / 10);
const scoreColor = (s: number) => (s >= 8.5 ? colors.good : s >= 7.5 ? '#E0A030' : colors.muted);

/** A Beli-style activity card: "maya rated Soft glam", score bubble, notes, photo and products. */
export function FeedPost({ post, onTry, profileId, comments, onComments }: Props) {
  const social = useSocial();
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const look = LOOKS.find((l) => l.id === post.lookId);
  const products = post.productIds.map((id) => PRODUCTS.find((p) => p.id === id)).filter((p) => !!p);
  const score = postScore(post);
  const title = look ? `${look.emoji} ${look.name}` : post.kind === 'skincare' ? '🧴 their skincare routine' : post.kind === 'makeup' ? '💄 a makeup look' : 'a look';
  const canReport = !!profileId && !!social.me && profileId !== social.me.id;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Pressable onPress={() => openUser(post.user)} accessibilityRole="link" accessibilityLabel={`@${post.user}`}>
          <View style={[styles.avatar, { backgroundColor: post.avatar }]}>
            <Text style={styles.avatarText}>{post.user[0].toUpperCase()}</Text>
          </View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.line}>
            <Text style={styles.bold} onPress={() => openUser(post.user)}>
              {post.user}
            </Text>
            {score !== null ? ' rated ' : ' shared '}
            <Text style={styles.bold}>{title}</Text>
          </Text>
          <Text style={styles.meta}>
            {products.length} product{products.length === 1 ? '' : 's'} · {post.ago}
          </Text>
        </View>
        {score !== null && (
          <View style={[styles.score, { borderColor: scoreColor(score) }]} accessibilityLabel={`Score ${score.toFixed(1)} out of 10`}>
            <Text style={[styles.scoreText, { color: scoreColor(score) }]}>{score.toFixed(1)}</Text>
          </View>
        )}
      </View>

      <Text style={styles.notes} numberOfLines={3}>
        <Text style={styles.notesLabel}>Notes: </Text>
        {post.caption}
      </Text>

      <View style={styles.media}>
        {post.image && <Image source={post.image} style={styles.photo} />}
        <View style={styles.thumbs}>
          {products.slice(0, 4).map((p) => (
            <View key={p.id} style={styles.thumbRow}>
              <ProductThumb category={p.category} size={30} />
              <Text style={styles.thumbName} numberOfLines={2}>
                {p.brand} {p.name}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <Action icon={liked ? '♥' : '♡'} label={String(post.likes + (liked ? 1 : 0))} active={liked} onPress={() => setLiked((v) => !v)} a11y={liked ? 'Unlike' : 'Like'} />
        {onComments && <Action icon="💬" label={String(comments ?? 0)} onPress={onComments} a11y="Comments" />}
        <Action icon="✨" label="Try" onPress={onTry} a11y="Try this look" />
        <View style={{ flex: 1 }} />
        <FollowButton profileId={profileId} compact />
        <Action icon={saved ? '★' : '☆'} active={saved} onPress={() => setSaved((v) => !v)} a11y={saved ? 'Unsave' : 'Save'} />
        {canReport && (
          <Action
            icon="•••"
            onPress={() => reportFlow(post.user, (reason) => social.report(profileId!, reason, post.id), 'post')}
            a11y="Report post"
          />
        )}
      </View>
    </View>
  );
}

function Action({ icon, label, active, onPress, a11y }: { icon: string; label?: string; active?: boolean; onPress: () => void; a11y: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={styles.action} accessibilityRole="button" accessibilityLabel={a11y}>
      <Text style={[styles.actionIcon, active && { color: colors.rose }]}>{icon}</Text>
      {label ? <Text style={styles.actionLabel}>{label}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card, borderRadius: radius, padding: 14, marginBottom: 12,
    borderWidth: 1, borderColor: colors.line,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  line: { fontSize: 15, color: colors.ink, lineHeight: 20 },
  bold: { fontWeight: '800' },
  meta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  score: { width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontSize: 15, fontWeight: '800' },
  notes: { color: colors.ink, fontSize: 14, lineHeight: 20, marginTop: 10 },
  notesLabel: { fontWeight: '700' },
  media: { flexDirection: 'row', gap: 12, marginTop: 12 },
  photo: { width: 120, height: 150, borderRadius: 12, backgroundColor: colors.line },
  thumbs: { flex: 1, gap: 8, justifyContent: 'center' },
  thumbRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thumbName: { flex: 1, fontSize: 12, color: colors.muted, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionIcon: { fontSize: 18, color: colors.muted },
  actionLabel: { fontSize: 13, color: colors.muted, fontWeight: '700' },
});
