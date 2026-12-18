import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MEMBERS } from '../data/leaderboard';
import { PublicProfile, useSocial } from '../SocialContext';
import { colors, radius } from '../theme';
import { Avatar } from './Avatar';
import { openUser } from '../openUser';
import { FollowButton } from './FollowButton';

/** Horizontal row of people you don't follow yet, each with a Follow button. */
export function SuggestedPeople({ onSeeAll, inset = 20, exclude }: { onSeeAll?: () => void; inset?: number; exclude?: string }) {
  const { me, byUsernames, isFollowing } = useSocial();
  const [found, setFound] = useState<Record<string, PublicProfile>>({});

  useEffect(() => {
    if (!me) return;
    let live = true;
    byUsernames(MEMBERS.map((m) => m.user))
      .then((f) => live && setFound(f))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [me, byUsernames]);

  const people = MEMBERS.filter((m) => m.user !== exclude && !(found[m.user] && isFollowing(found[m.user].id)));
  if (people.length === 0) return null;

  return (
    <View>
      <View style={[styles.head, { paddingHorizontal: inset }]}>
        <Text style={styles.title}>Suggested for you</Text>
        {onSeeAll && (
          <Pressable onPress={onSeeAll} hitSlop={8} accessibilityRole="button">
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: inset }]}>
        {people.map((m) => (
          <View key={m.user} style={styles.card}>
            <Pressable onPress={() => openUser(m.user)} style={{ alignItems: 'center' }} accessibilityRole="link">
              <Avatar uri={found[m.user]?.avatar_url} name={m.user} color={m.avatar} size={56} />
              <Text style={styles.name} numberOfLines={1}>
                @{m.user}
              </Text>
              <Text style={styles.meta}>🔥 {m.streak}-day streak</Text>
            </Pressable>
            <FollowButton profileId={found[m.user]?.id} compact always wide />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '800', color: colors.ink },
  seeAll: { color: colors.rose, fontSize: 14, fontWeight: '700' },
  row: { gap: 10 },
  card: {
    width: 140, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius,
    paddingTop: 16, paddingBottom: 14, paddingHorizontal: 14,
  },
  name: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 10 },
  meta: { fontSize: 12, color: colors.muted, marginTop: 3, marginBottom: 12 },
});
