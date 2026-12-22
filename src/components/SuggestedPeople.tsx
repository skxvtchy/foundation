import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { PublicProfile, useSocial } from '../SocialContext';
import { radius, createStyles, useTheme } from '../theme';
import { Avatar } from './Avatar';
import { openUser } from '../openUser';
import { FollowButton } from './FollowButton';
import { FadeIn, PressableScale } from './Motion';
import { Skeleton } from './Skeleton';

/** People you don't follow yet, each with a Follow button: a horizontal row, or an even two-column grid with `vertical`. */
export function SuggestedPeople({
  onSeeAll, inset = 20, exclude, vertical,
}: { onSeeAll?: () => void; inset?: number; exclude?: string; vertical?: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, suggested, isFollowing, blockedIds } = useSocial();
  const [found, setFound] = useState<PublicProfile[] | null>(null);

  useEffect(() => {
    let live = true;
    suggested().then(
      (list) => live && setFound(list),
      () => live && setFound([]),
    );
    return () => {
      live = false;
    };
  }, [me, suggested]);

  const people = (found ?? [])
    .filter((p) => p.id !== me?.id && p.username !== exclude && p.is_public && !isFollowing(p.id) && !blockedIds.has(p.id))
    .slice(0, 12);
  const loading = !found;
  if (people.length === 0 && !loading) {
    // The Following tab is never left blank: it offers the people search instead.
    return vertical && onSeeAll ? (
      <View style={styles.find}>
        <SymbolView name={{ ios: 'person.2.fill', android: 'group', web: 'group' }} size={40} tintColor={colors.rose} fallback={null} />
        <Text style={styles.title}>Find people to follow</Text>
        <PressableScale style={styles.findBtn} onPress={onSeeAll} accessibilityRole="button">
          <Text style={styles.findText}>Find people</Text>
        </PressableScale>
      </View>
    ) : null;
  }

  const blank = (i: number) => (
    <View key={i} style={[styles.card, vertical && styles.cardGrid]}>
      <Skeleton width={vertical ? 72 : 56} height={vertical ? 72 : 56} radius={36} />
      <Skeleton width={84} height={13} style={{ marginTop: 12 }} />
      <Skeleton width={60} height={11} style={{ marginTop: 7, marginBottom: 14 }} />
      <Skeleton width={vertical ? '80%' : '100%'} height={34} radius={17} />
    </View>
  );

  const card = (m: (typeof people)[number], i: number) => (
    <FadeIn
      key={m.id}
      delay={Math.min(i * 50, 400)}
      style={[styles.card, vertical && styles.cardGrid]}
    >
      <Pressable onPress={() => openUser(m.username)} style={[{ alignItems: 'center' }, vertical && styles.cardInner]} accessibilityRole="link">
        <Avatar uri={m.avatar_url} name={m.username} color={m.avatar_color} size={vertical ? 72 : 56} />
        <Text style={styles.name} numberOfLines={1}>
          @{m.username}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>{m.display_name || ' '}</Text>
      </Pressable>
      {vertical ? (
        <View style={styles.followPad}>
          <FollowButton profileId={m.id} compact always wide />
        </View>
      ) : (
        <FollowButton profileId={m.id} compact always wide />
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
          {loading && [0, 1, 2, 3].map((i) => <View key={i} style={styles.gridCell}>{blank(i)}</View>)}
          {people.map((m, i) => (
            <View key={m.id} style={styles.gridCell}>
              {card(m, i)}
            </View>
          ))}
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: inset }]}>
          {loading ? [0, 1, 2].map(blank) : people.map(card)}
        </ScrollView>
      )}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  find: { alignItems: 'center', gap: 14, paddingVertical: 96 },
  findBtn: { backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 28, paddingVertical: 14 },
  findText: { color: '#fff', fontSize: 16, fontWeight: '600' },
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
  meta: { fontSize: 12, color: colors.muted, marginTop: 3, marginBottom: 12 },
}));
