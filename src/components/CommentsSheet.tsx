import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openUser } from '../openUser';
import { Avatar } from './Avatar';
import { Comment, useSocial } from '../SocialContext';
import { colors } from '../theme';

/** Quick reactions: tap to add to your comment, long-press to send on its own. */
const EMOJI = ['😍', '🔥', '💋', '✨', '👏', '😭', '💕', '🙌', '💅', '😮'];

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

type Props = { postId: string | null; onClose: () => void; onCount?: (postId: string, count: number) => void };

export function CommentsSheet({ postId, onClose, onCount }: Props) {
  const { me, comments, addComment, deleteComment } = useSocial();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<Comment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!postId || !me) return;
    let live = true;
    comments(postId)
      .then((c) => live && (setList(c), setError(null)))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
      setList(null);
      setText('');
    };
  }, [postId, me, comments]);

  const send = async (body: string) => {
    if (!postId || !body.trim() || sending) return;
    setSending(true);
    try {
      const c = await addComment(postId, body);
      const next = [...(list ?? []), c];
      setList(next);
      setText('');
      onCount?.(postId, next.length);
    } catch (e) {
      Alert.alert('Couldn’t comment', e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  const remove = (c: Comment) =>
    Alert.alert('Delete comment?', c.body, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          deleteComment(c.id)
            .then(() => {
              const next = (list ?? []).filter((x) => x.id !== c.id);
              setList(next);
              if (postId) onCount?.(postId, next.length);
            })
            .catch((e: Error) => Alert.alert('Something went wrong', e.message)),
      },
    ]);

  return (
    <Modal visible={!!postId} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} transparent={Platform.OS === 'web'}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <View style={{ width: 60 }} />
          <Text style={styles.title}>Comments</Text>
          <Pressable onPress={onClose} hitSlop={8} style={{ width: 60 }} accessibilityRole="button">
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>

        {!me ? (
          <Text style={styles.empty}>Sign in to read and write comments.</Text>
        ) : error ? (
          <Text style={[styles.empty, { color: colors.bad }]}>{error}</Text>
        ) : list === null ? (
          <ActivityIndicator style={{ marginTop: 32 }} color={colors.rose} />
        ) : (
          <FlatList
            data={list}
            keyExtractor={(c) => c.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={<Text style={styles.empty}>No comments yet. Say something nice 💕</Text>}
            renderItem={({ item }) => (
              <Pressable onLongPress={item.author?.id === me.id ? () => remove(item) : undefined} style={styles.comment}>
                <Pressable
                  onPress={() => {
                    if (!item.author) return;
                    onClose();
                    openUser(item.author.username);
                  }}
                  accessibilityRole="link"
                >
                  <Avatar uri={item.author?.avatar_url} name={item.author?.username ?? '?'} color={item.author?.avatar_color ?? colors.line} size={34} />
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text style={styles.body}>
                    <Text style={styles.user}>{item.author?.username ?? 'someone'} </Text>
                    {item.body}
                  </Text>
                  <Text style={styles.meta}>
                    {ago(item.created_at)}
                    {item.author?.id === me.id ? ' · hold to delete' : ''}
                  </Text>
                </View>
              </Pressable>
            )}
          />
        )}

        {me && (
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <View style={styles.emojiRow}>
              {EMOJI.map((e) => (
                <Pressable
                  key={e}
                  onPress={() => setText((t) => t + e)}
                  onLongPress={() => send(e)}
                  hitSlop={4}
                  style={({ pressed }) => [styles.emojiBtn, pressed && { transform: [{ scale: 1.25 }] }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${e}`}
                >
                  <Text style={styles.emoji}>{e}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.inputRow}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Add a comment…"
                placeholderTextColor={colors.tertiary}
                style={styles.input}
                maxLength={500}
                multiline
              />
              <Pressable
                onPress={() => send(text)}
                disabled={!text.trim() || sending}
                style={[styles.send, (!text.trim() || sending) && { opacity: 0.4 }]}
                accessibilityRole="button"
              >
                <Text style={styles.sendText}>Post</Text>
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator,
  },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  done: { textAlign: 'right', color: colors.rose, fontSize: 17, fontWeight: '700' },
  list: { padding: 16, gap: 16, flexGrow: 1 },
  comment: { flexDirection: 'row', gap: 10 },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800' },
  body: { fontSize: 15, color: colors.ink, lineHeight: 20 },
  user: { fontWeight: '700' },
  meta: { fontSize: 12, color: colors.muted, marginTop: 3 },
  empty: { textAlign: 'center', color: colors.muted, fontSize: 15, marginTop: 32, paddingHorizontal: 32 },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator, paddingHorizontal: 12, paddingTop: 8,
    backgroundColor: colors.card,
  },
  emojiRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, paddingBottom: 8 },
  emojiBtn: { padding: 2 },
  emoji: { fontSize: 26 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1, minHeight: 40, maxHeight: 110, borderRadius: 20, backgroundColor: '#F3EDEF', paddingHorizontal: 14,
    paddingTop: 10, paddingBottom: 10, fontSize: 15, color: colors.ink,
  },
  send: { paddingHorizontal: 12, paddingVertical: 10 },
  sendText: { color: colors.rose, fontWeight: '800', fontSize: 16 },
});
