import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { PublicProfile, useSocial } from '../SocialContext';
import { radius, createStyles } from '../theme';
import { Avatar } from './Avatar';
import { openUser } from '../openUser';
import { FollowButton } from './FollowButton';
import { FadeIn } from './Motion';
import { Skeleton } from './Skeleton';

/** People to follow, loaded once for a screen that shows several rows; null while loading. A new `reload` loads them again. */
export function useSuggested(reload = 0) {
  const { me, suggested } = useSocial();
  const [found, setFound] = useState<PublicProfile[] | null>(null);
  useEffect(() => {
    void reload;
    let live = true;
    suggested().then(
      (list) => live && setFound(list),
      () => live && setFound((prev) => prev ?? []),
    );
    return () => {
      live = false;
    };
  }, [me, suggested, reload]);
  return found;
}

type Props = { onSeeAll?: () => void; inset?: number; exclude?: string; vertical?: boolean };

/** People you don't follow yet, each with a Follow button: a horizontal row, or an even two-column grid with `vertical`. */
export function SuggestedPeople(props: Props) {
  return <SuggestedList {...props} found={useSuggested()} />;
}

/** How many people a row between posts shows. */
const ROW = 6;

/** The same, from a list loaded by the screen. `page` picks different people for each row, starting over after the last. */
export function SuggestedList({
  found, page, onSeeAll, inset = 20, exclude, vertical,
}: Props & { found: PublicProfile[] | null; page?: number }) {
  const styles = useStyles();
  const { me, isFollowing, blockedIds } = useSocial();

  const all = (found ?? []).filter(
    (p) => p.id !== me?.id && p.username !== exclude && p.is_public && !isFollowing(p.id) && !blockedIds.has(p.id),
  );
  const start = page === undefined ? 0 : (page % Math.max(1, Math.ceil(all.length / ROW))) * ROW;
  const people = all.slice(start, start + (page === undefined ? 12 : ROW));
  const loading = !found;
  if (people.length === 0 && !loading) {
    return vertical ? (
      <View style={{ paddingHorizontal: inset }}>
        <Text style={styles.title}>Suggested people</Text>
        <Text style={styles.none}>No one new to suggest right now. Pull down to check again.</Text>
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
        <Text style={styles.title}>Suggested people</Text>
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
  none: { fontSize: 14, lineHeight: 20, color: colors.muted, marginTop: 6 },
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
