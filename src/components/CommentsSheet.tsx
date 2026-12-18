import { ReactNode, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, Dimensions, PanResponder, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openUser } from '../openUser';
import { Avatar } from './Avatar';
import { Comment, useSocial } from '../SocialContext';
import { createStyles, useTheme } from '../theme';

/** Quick reactions: tap to add to your comment, long-press to send on its own. */
const EMOJI = ['😍', '🔥', '💋', '✨', '👏', '😭', '💕', '🙌', '💅', '😮'];

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

type Props = {
  postId: string | null;
  onClose: () => void;
  onCount?: (postId: string, count: number) => void;
  /** The post itself, shown above its comments (the sheet opens taller when given). */
  header?: ReactNode;
  title?: string;
};

export function CommentsSheet({ postId, onClose, onCount, header, title = 'Comments' }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, comments, addComment, deleteComment } = useSocial();
  const insets = useSafeAreaInsets();
  // Bottom sheet: slides up over a dimmed backdrop; drag the handle down (or tap outside) to close.
  const sheetH = Math.round(Dimensions.get('window').height * (header ? 0.9 : 0.72));
  const [y] = useState(() => new Animated.Value(sheetH));
  const open = !!postId;
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  // Closed from outside (e.g. after opening a profile from the post): hide right away.
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open) setShown(false);
  }
  useEffect(() => {
    if (!open) return;
    y.setValue(sheetH);
    Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 14 }).start();
  }, [open, sheetH, y]);
  const close = useMemo(
    () => () =>
      Animated.timing(y, { toValue: sheetH, duration: 200, useNativeDriver: true }).start(() => {
        setShown(false);
        onClose();
      }),
    [y, sheetH, onClose],
  );
  const drag = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 120 || g.vy > 0.8) close();
          else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
        },
      }),
    [y, close],
  );
  const backdrop = y.interpolate({ inputRange: [0, sheetH], outputRange: [0.4, 0], extrapolate: 'clamp' });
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
    <Modal visible={open || shown} animationType="none" transparent statusBarTranslucent onRequestClose={close}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: backdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close comments" />
      </Animated.View>
      <KeyboardAvoidingView style={styles.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none">
      <Animated.View style={[styles.root, { height: sheetH, transform: [{ translateY: y }] }]}>
        <View style={styles.header} {...drag.panHandlers}>
          <View style={styles.grabber} />
          <Text style={styles.title}>{title}</Text>
        </View>

        {
          <FlatList
            data={me && !error ? (list ?? []) : []}
            keyExtractor={(c) => c.id}
            contentContainerStyle={styles.list}
            ListHeaderComponent={
              header ? (
                <View>
                  {header}
                  <Text style={styles.section}>Comments{list && list.length > 0 ? ` · ${list.length}` : ''}</Text>
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              !me ? (
                <Text style={styles.empty}>Sign in to read and write comments.</Text>
              ) : error ? (
                <Text style={[styles.empty, { color: colors.bad }]}>{error}</Text>
              ) : list === null ? (
                <ActivityIndicator style={{ marginTop: 32 }} color={colors.rose} />
              ) : (
                <Text style={styles.empty}>No comments yet. Say something nice 💕</Text>
              )
            }
            renderItem={({ item }) => (
              <Pressable onLongPress={item.author?.id === me?.id ? () => remove(item) : undefined} style={styles.comment}>
                <Pressable
                  onPress={() => {
                    if (!item.author) return;
                    close();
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
                    {item.author?.id === me?.id ? ' · hold to delete' : ''}
                  </Text>
                </View>
              </Pressable>
            )}
          />
        }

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
      </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = createStyles((colors) => ({
  wrap: { flex: 1, justifyContent: 'flex-end' },
  root: {
    backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 20, elevation: 12,
  },
  grabber: { width: 38, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 10 },
  header: {
    alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator,
  },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  done: { textAlign: 'right', color: colors.rose, fontSize: 17, fontWeight: '700' },
  list: { padding: 16, gap: 16, flexGrow: 1 },
  section: { fontSize: 15, fontWeight: '800', color: colors.ink, marginTop: 4 },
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
    flex: 1, minHeight: 40, maxHeight: 110, borderRadius: 20, backgroundColor: colors.fill, paddingHorizontal: 14,
    paddingTop: 10, paddingBottom: 10, fontSize: 15, color: colors.ink,
  },
  send: { paddingHorizontal: 12, paddingVertical: 10 },
  sendText: { color: colors.rose, fontWeight: '800', fontSize: 16 },
}));
