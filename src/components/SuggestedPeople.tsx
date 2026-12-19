import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { MEMBERS } from '../data/leaderboard';
import { PublicProfile, useSocial } from '../SocialContext';
import { radius, createStyles, useTheme } from '../theme';
import { Avatar } from './Avatar';
import { openUser } from '../openUser';
import { FollowButton } from './FollowButton';
import { FadeIn } from './Motion';

/** People you don't follow yet, each with a Follow button: a horizontal row, or an even two-column grid with `vertical`. */
export function SuggestedPeople({
  onSeeAll, inset = 20, exclude, vertical,
}: { onSeeAll?: () => void; inset?: number; exclude?: string; vertical?: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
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

  const card = (m: (typeof people)[number], i: number) => (
    <FadeIn
      key={m.user}
      delay={Math.min(i * 50, 400)}
      style={[styles.card, vertical && styles.cardGrid]}
    >
      <Pressable onPress={() => openUser(m.user)} style={[{ alignItems: 'center' }, vertical && styles.cardInner]} accessibilityRole="link">
        <Avatar uri={found[m.user]?.avatar_url} name={m.user} color={m.avatar} size={vertical ? 72 : 56} />
        <Text style={styles.name} numberOfLines={1}>
          @{m.user}
        </Text>
        <View style={styles.metaRow}>
          <SymbolView name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }} size={12} tintColor={colors.rose} fallback={null} />
          <Text style={styles.meta}>{m.streak}-day streak</Text>
        </View>
      </Pressable>
      {vertical ? (
        <View style={styles.followPad}>
          <FollowButton profileId={found[m.user]?.id} compact always wide />
        </View>
      ) : (
        <FollowButton profileId={found[m.user]?.id} compact always wide />
      )}
    </FadeIn>
  );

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
      {vertical ? (
        // An even grid: rows of two cards, all the same size.
        <View style={[styles.grid, { paddingHorizontal: inset }]}>
          {people.map((m, i) => (
            <View key={m.user} style={styles.gridCell}>
              {card(m, i)}
            </View>
          ))}
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: inset }]}>
          {people.map(card)}
        </ScrollView>
      )}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '600', color: colors.ink },
  seeAll: { color: colors.rose, fontSize: 14, fontWeight: '700' },
  row: { gap: 10 },
  card: {
    width: 140, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius, borderCurve: 'continuous',
    paddingTop: 16, paddingBottom: 14, paddingHorizontal: 14,
  },
  cardGrid: {
    width: '100%', paddingTop: 18, paddingHorizontal: 0, paddingBottom: 16, borderWidth: 1, borderColor: colors.line,
    borderRadius: radius + 6, overflow: 'hidden',
  },
  cardInner: { paddingHorizontal: 14 },
  followPad: { alignSelf: 'stretch', paddingHorizontal: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  gridCell: { width: '48.5%' },
  name: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3, marginBottom: 12 },
  meta: { fontSize: 12, color: colors.muted },
}));
