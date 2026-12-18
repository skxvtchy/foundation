import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { FollowButton } from '../components/FollowButton';
import { SuggestedPeople } from '../components/SuggestedPeople';
import { openUser } from '../openUser';
import { PublicProfile, useSocial } from '../SocialContext';
import { createStyles, useTheme } from '../theme';

/** Full-screen search for other members. */
export function SearchScreen({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, search } = useSocial();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ q: string; people: PublicProfile[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const q = query.trim().replace(/^@/, '');

  useEffect(() => {
    if (!me || !q) return;
    let live = true;
    const t = setTimeout(() => {
      search(q)
        .then((people) => {
          if (!live) return;
          setError(null);
          setResults({ q, people });
        })
        .catch((e: Error) => live && setError(e.message));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [me, q, search]);

  const people = results?.q === q ? results.people : null;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.bar}>
        <View style={styles.field}>
          <SymbolView name="magnifyingglass" size={16} tintColor={colors.muted} fallback={<Text style={styles.icon}>⌕</Text>} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search people"
            placeholderTextColor={colors.muted}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            style={styles.input}
          />
        </View>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
      </View>

      {!me ? (
        <Text style={styles.empty}>Sign in to search for people.</Text>
      ) : !q ? (
        <View style={{ paddingTop: 8 }}>
          <SuggestedPeople inset={16} />
        </View>
      ) : error ? (
        <Text style={[styles.empty, { color: colors.bad }]}>{error}</Text>
      ) : people === null ? (
        <ActivityIndicator style={{ marginTop: 32 }} color={colors.rose} />
      ) : (
        <FlatList
          data={people}
          keyExtractor={(p) => p.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingVertical: 8 }}
          ListEmptyComponent={<Text style={styles.empty}>No one found for “{q}”.</Text>}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Pressable style={styles.person} onPress={() => openUser(item.username)} accessibilityRole="link">
                <Avatar uri={item.avatar_url} name={item.display_name || item.username} color={item.avatar_color} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{item.display_name || item.username}</Text>
                  <Text style={styles.handle} numberOfLines={1}>@{item.username}</Text>
                </View>
              </Pressable>
              {item.id !== me.id && <FollowButton profileId={item.id} compact />}
            </View>
          )}
        />
      )}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  field: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, borderRadius: 12,
    backgroundColor: colors.card, paddingHorizontal: 12,
  },
  icon: { fontSize: 18, color: colors.muted },
  input: { flex: 1, fontSize: 16, color: colors.ink, padding: 0 },
  cancel: { fontSize: 16, color: colors.rose, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  handle: { fontSize: 14, color: colors.muted },
  empty: { textAlign: 'center', color: colors.muted, fontSize: 15, marginTop: 40, paddingHorizontal: 32 },
}));
