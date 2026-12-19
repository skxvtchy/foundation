import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { FollowButton } from '../components/FollowButton';
import { openUser } from '../openUser';
import { usePaged } from '../paging';
import { FollowList, PublicProfile, useSocial } from '../SocialContext';
import { createStyles, useTheme } from '../theme';

export type PeopleTab = FollowList | 'find';

const TABS: { key: PeopleTab; label: string }[] = [
  { key: 'followers', label: 'Followers' },
  { key: 'following', label: 'Following' },
  { key: 'find', label: 'Find people' },
];

/** Your followers, who you follow, and a username search, each with Follow buttons. */
export function PeopleScreen({ initialTab, onClose }: { initialTab: PeopleTab; onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, list, search, version } = useSocial();
  const [tab, setTab] = useState<PeopleTab>(initialTab);
  const [query, setQuery] = useState('');
  // Following list refreshes after a follow/unfollow; followers and search don't need to.
  const followingVersion = tab === 'following' ? version : 0;
  const myId = me?.id;
  const fetchPage = useCallback(
    (offset: number, limit: number) => {
      void followingVersion;
      return tab === 'find' ? search(query, offset, limit) : list(myId!, tab, offset, limit);
    },
    [tab, query, myId, search, list, followingVersion],
  );
  const { items: people, error, loadMore, loading, done } = usePaged<PublicProfile>(myId ? fetchPage : null, (p) => p.id, {
    delay: tab === 'find' ? 250 : 0,
  });

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <SymbolView name="chevron.left" size={16} weight="semibold" tintColor={colors.ink} fallback={<Text style={styles.backText}>‹</Text>} />
        </Pressable>
        <Text style={styles.title}>{me ? `@${me.username}` : 'People'}</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable
            key={t.key}
            style={[styles.tab, tab === t.key && styles.tabOn]}
            onPress={() => setTab(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.key }}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'find' && (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search usernames"
          placeholderTextColor={colors.tertiary}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={styles.search}
        />
      )}

      {!me ? (
        <Text style={styles.empty}>Sign in to follow people and see your followers.</Text>
      ) : error ? (
        <Text style={[styles.empty, { color: colors.bad }]}>{error}</Text>
      ) : people === null ? (
        <ActivityIndicator style={{ marginTop: 32 }} color={colors.rose} />
      ) : (
        <FlatList
          data={people}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={loading && !done ? <ActivityIndicator style={{ marginVertical: 16 }} color={colors.rose} /> : undefined}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {tab === 'followers'
                ? 'No followers yet. Share your invite code to bring friends in.'
                : tab === 'following'
                  ? 'You’re not following anyone yet. Find people to follow.'
                  : 'No one matches that username.'}
            </Text>
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Pressable style={styles.person} onPress={() => openUser(item.username)} accessibilityRole="link">
                <Avatar uri={item.avatar_url} name={item.display_name || item.username} color={item.avatar_color} size={44} />
                <View style={{ flex: 1 }}>
                  {item.display_name ? <Text style={styles.displayName} numberOfLines={1}>{item.display_name}</Text> : null}
                  <Text style={styles.username} numberOfLines={1}>
                    @{item.username}
                    {item.id === me.id ? <Text style={styles.you}>  (you)</Text> : null}
                  </Text>
                </View>
              </Pressable>
              <FollowButton profileId={item.id} />
            </View>
          )}
        />
      )}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 22, color: colors.ink, fontWeight: '600' },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  tabs: {
    flexDirection: 'row', marginHorizontal: 16, marginTop: 4, backgroundColor: colors.fill, borderRadius: 999, padding: 4,
  },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  tabOn: { backgroundColor: colors.card },
  tabText: { fontWeight: '600', color: colors.muted, fontSize: 14 },
  tabTextOn: { color: colors.ink },
  search: {
    marginHorizontal: 16, marginTop: 12, height: 44, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1,
    borderColor: colors.line, paddingHorizontal: 14, fontSize: 16, color: colors.ink,
  },
  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator,
  },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  displayName: { fontSize: 16, fontWeight: '700', color: colors.ink },
  username: { fontSize: 15, fontWeight: '600', color: colors.ink },
  you: { color: colors.muted, fontWeight: '400' },
  empty: { textAlign: 'center', color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 32, paddingHorizontal: 32 },
}));
