import { ComponentRef, forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View } from 'react-native';
import { openUser } from '../openUser';
import { reportFlow } from '../reportFlow';
import { usePaged } from '../paging';
import { Comment, useSocial } from '../SocialContext';
import { createStyles, useTheme } from '../theme';
import { Avatar } from './Avatar';

/** Quick reactions: tap one to post it as a comment straight away. */
const EMOJI = ['😍', '🔥', '💋', '✨', '👏', '😭', '💕', '🙌', '💅', '😮'];

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export type PostCommentsHandle = { focus: () => void };

/** Where a product's comments live in the comments table. */
export const productCommentsId = (productId: string) => `product:${productId}`.slice(0, 64);

/**
 * A post's comments, right on its page: the box to write one, a row of emoji, then the comments.
 * Product pages use it too, with postId "product:<id>" (see productCommentsId). `flush` drops the side
 * padding for a page that already has its own.
 */
export const PostComments = forwardRef<PostCommentsHandle, { postId: string; onCount?: (n: number) => void; flush?: boolean }>(function PostComments(
  { postId, onCount, flush },
  ref,
) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, comments, commentCount, addComment, deleteComment, report, block } = useSocial();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), []);

  const fetchPage = useCallback((offset: number, limit: number) => comments(postId, offset, limit), [postId, comments]);
  const { items: list, error, loadMore, loading, done, setItems } = usePaged<Comment>(me ? fetchPage : null, (c) => c.id);
  const sorted = useMemo(() => [...(list ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at)), [list]);
  const [total, setTotal] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!me) return;
    let live = true;
    commentCount(postId)
      .then((n) => {
        if (!live) return;
        setTotal(n);
        onCount?.(n);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
    // onCount is a parent callback; only refetch for a new post or user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId, me, commentCount]);

  const setCount = (n: number) => {
    setTotal(n);
    onCount?.(n);
  };

  const send = async (body: string) => {
    if (!body.trim() || sending) return;
    setSending(true);
    try {
      const c = await addComment(postId, body);
      setItems((l) => [...l, c]);
      setText('');
      setCount((total ?? list?.length ?? 0) + 1);
    } catch (e) {
      Alert.alert('Couldn’t comment', e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  /** Someone else's comment: report it or block them (App Store guideline 1.2). */
  const moderate = (c: Comment) => {
    const author = c.author;
    if (!author) return;
    Alert.alert(`@${author.username}`, c.body, [
      { text: 'Report comment', style: 'destructive', onPress: () => reportFlow(author.username, (reason) => report(author.id, `Comment: ${reason}`), 'account') },
      {
        text: `Block @${author.username}`,
        style: 'destructive',
        onPress: () =>
          block(author.id)
            .then(() => setItems((l) => l.filter((x) => x.author?.id !== author.id)))
            .catch((e: Error) => Alert.alert('Couldn’t block', e.message)),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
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
              setItems((l) => l.filter((x) => x.id !== c.id));
              setCount(Math.max(0, (total ?? list?.length ?? 1) - 1));
            })
            .catch((e: Error) => Alert.alert('Something went wrong', e.message)),
      },
    ]);

  const n = total ?? list?.length ?? 0;
  return (
    <View style={[styles.wrap, flush && { paddingHorizontal: 0 }]}>
      <Text style={[styles.section, flush && styles.sectionFlush]}>Comments{n > 0 ? ` · ${n}` : ''}</Text>

      {!me ? (
        <Text style={styles.empty}>Sign in to read and write comments.</Text>
      ) : (
        <>
          <View style={styles.inputRow}>
            <Avatar uri={me.avatar_url} name={me.username ?? '?'} color={me.avatar_color ?? colors.line} size={34} />
            <TextInput
              ref={input}
              value={text}
              onChangeText={setText}
              placeholder="Add a comment…"
              placeholderTextColor={colors.tertiary}
              style={styles.input}
              maxLength={500}
              multiline
            />
            {!!text.trim() && (
              <Pressable onPress={() => send(text)} disabled={sending} hitSlop={8} accessibilityRole="button">
                {sending ? <ActivityIndicator color={colors.rose} /> : <Text style={styles.sendText}>Post</Text>}
              </Pressable>
            )}
          </View>
          <View style={styles.emojiRow}>
            {EMOJI.map((e) => (
              <Pressable
                key={e}
                onPress={() => send(e)}
                disabled={sending}
                hitSlop={4}
                style={({ pressed }) => pressed && { transform: [{ scale: 1.25 }] }}
                accessibilityRole="button"
                accessibilityLabel={`Comment ${e}`}
              >
                <Text style={styles.emoji}>{e}</Text>
              </Pressable>
            ))}
          </View>

          {error ? (
            <Text style={[styles.empty, { color: colors.bad }]}>{error}</Text>
          ) : list === null ? (
            <ActivityIndicator style={{ marginTop: 16 }} color={colors.rose} />
          ) : sorted.length === 0 ? (
            <Text style={styles.empty}>No comments yet. Say something nice 💕</Text>
          ) : (
            <View style={styles.list}>
              {sorted.map((item) => (
                <Pressable key={item.id} onLongPress={item.author?.id === me.id ? () => remove(item) : () => moderate(item)} style={styles.comment}>
                  <Pressable onPress={() => item.author && openUser(item.author.username)} accessibilityRole="link">
                    <Avatar uri={item.author?.avatar_url} name={item.author?.username ?? '?'} color={item.author?.avatar_color ?? colors.line} size={34} />
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.body}>
                      <Text style={styles.user}>{item.author?.username ?? 'someone'} </Text>
                      {item.body}
                    </Text>
                    <Text style={styles.meta}>
                      {ago(item.created_at)}
                      {item.author?.id === me.id ? ' · hold to delete' : ' · hold to report'}
                    </Text>
                  </View>
                </Pressable>
              ))}
              {!done && (
                <Pressable onPress={loadMore} disabled={loading} hitSlop={8} accessibilityRole="button">
                  {loading ? <ActivityIndicator color={colors.rose} /> : <Text style={styles.more}>View more comments</Text>}
                </Pressable>
              )}
            </View>
          )}
        </>
      )}
    </View>
  );
});

const useStyles = createStyles((colors) => ({
  wrap: { paddingHorizontal: 22, marginTop: 24 },
  section: { fontSize: 20, fontWeight: '700', color: colors.ink, marginBottom: 14 },
  // On a product page: match its own section headings.
  sectionFlush: { fontSize: 17, fontWeight: '400', marginTop: 4, marginBottom: 12 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1, minHeight: 42, maxHeight: 110, borderRadius: 21, backgroundColor: colors.fill, paddingHorizontal: 16,
    paddingTop: 11, paddingBottom: 11, fontSize: 15, color: colors.ink,
  },
  sendText: { color: colors.rose, fontWeight: '700', fontSize: 16 },
  emojiRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingHorizontal: 2 },
  emoji: { fontSize: 26 },
  list: { gap: 16, marginTop: 20 },
  comment: { flexDirection: 'row', gap: 10 },
  body: { fontSize: 15, color: colors.ink, lineHeight: 20 },
  user: { fontWeight: '700' },
  meta: { fontSize: 12, color: colors.muted, marginTop: 3 },
  more: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  empty: { color: colors.muted, fontSize: 15, marginTop: 18 },
}));
