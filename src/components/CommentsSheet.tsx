import { SymbolView } from 'expo-symbols';
import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, Dimensions, PanResponder, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openUser } from '../openUser';
import { reportFlow } from '../reportFlow';
import { usePaged } from '../paging';
import { Avatar } from './Avatar';
import { Comment, useSocial } from '../SocialContext';
import { createStyles, useTheme } from '../theme';

/** Quick reactions: tap one to post it as a comment straight away. */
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
  const { me, comments, commentCount, addComment, deleteComment, report, block } = useSocial();
  const insets = useSafeAreaInsets();
  // Bottom sheet: slides up over a dimmed backdrop. Close it with the ✕, by tapping outside, or by
  // dragging down anywhere on it once the comments are scrolled to the top.
  const sheetH = Math.round(Dimensions.get('window').height * (header ? 0.78 : 0.6));
  // Whether the comments are scrolled to the top: only then does dragging the list pull the sheet down.
  const [atTop, setAtTop] = useState(true);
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
        // Header and composer: any downward drag. Over the list: only once it's scrolled to the top,
        // so scrolling the comments still works.
        onMoveShouldSetPanResponder: (_, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
        onMoveShouldSetPanResponderCapture: (_, g) => atTop && g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
        onPanResponderTerminationRequest: () => false,
        // Follows the finger down; resists a little when pulled up past the top.
        onPanResponderMove: (_, g) => y.setValue(g.dy > 0 ? g.dy : g.dy / 4),
        onPanResponderRelease: (_, g) => {
          if (g.dy > sheetH * 0.18 || g.vy > 0.45) close();
          else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
        },
        onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start(),
      }),
    [y, close, sheetH, atTop],
  );
  const backdrop = y.interpolate({ inputRange: [0, sheetH], outputRange: [0.4, 0], extrapolate: 'clamp' });
  // Comments load a page at a time as you scroll; the total comes from the server.
  const fetchPage = useCallback((offset: number, limit: number) => comments(postId!, offset, limit), [postId, comments]);
  const { items: list, error, loadMore, loading, done, setItems } = usePaged<Comment>(postId && me ? fetchPage : null, (c) => c.id);
  // Oldest first, even after your new comment lands before the older pages have loaded.
  const sorted = useMemo(() => [...(list ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at)), [list]);
  const [total, setTotal] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!postId || !me) return;
    let live = true;
    commentCount(postId)
      .then((n) => live && setTotal(n))
      .catch(() => {});
    return () => {
      live = false;
      setTotal(null);
      setText('');
    };
  }, [postId, me, commentCount]);

  const send = async (body: string) => {
    if (!postId || !body.trim() || sending) return;
    setSending(true);
    try {
      const c = await addComment(postId, body);
      // Shown at the end right away; if older pages are still unloaded it's de-duplicated when they arrive.
      setItems((l) => [...l, c]);
      setText('');
      const n = (total ?? list?.length ?? 0) + 1;
      setTotal(n);
      onCount?.(postId, n);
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
              const n = Math.max(0, (total ?? list?.length ?? 1) - 1);
              setTotal(n);
              if (postId) onCount?.(postId, n);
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
      <Animated.View style={[styles.root, { height: sheetH, transform: [{ translateY: y }] }]} {...drag.panHandlers}>
        <View style={styles.header}>
          <View style={styles.grabber} />
          <Text style={styles.title}>{title}</Text>
          <Pressable onPress={close} hitSlop={10} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close">
            <SymbolView
              name={{ ios: 'xmark', android: 'close', web: 'close' }}
              size={13}
              weight="bold"
              tintColor={colors.ink}
              fallback={<Text style={styles.closeText}>×</Text>}
            />
          </Pressable>
        </View>

        {
          <FlatList
            data={me && !error ? sorted : []}
            keyExtractor={(c) => c.id}
            contentContainerStyle={styles.list}
            onScroll={(e) => {
              const top = e.nativeEvent.contentOffset.y <= 0;
              if (top !== atTop) setAtTop(top);
            }}
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={list && loading && !done ? <ActivityIndicator style={{ marginVertical: 16 }} color={colors.rose} /> : undefined}
            scrollEventThrottle={16}
            bounces={false}
            ListHeaderComponent={
              header ? (
                <View>
                  {header}
                  <Text style={styles.section}>Comments{(total ?? list?.length ?? 0) > 0 ? ` · ${total ?? list!.length}` : ''}</Text>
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
              <Pressable onLongPress={item.author?.id === me?.id ? () => remove(item) : () => moderate(item)} style={styles.comment}>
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
                    {item.author?.id === me?.id ? ' · hold to delete' : ' · hold to report'}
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
                  onPress={() => send(e)}
                  disabled={sending}
                  hitSlop={4}
                  style={({ pressed }) => [styles.emojiBtn, pressed && { transform: [{ scale: 1.25 }] }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Comment ${e}`}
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
    backgroundColor: colors.bg, borderTopLeftRadius: 38, borderTopRightRadius: 38, borderCurve: 'continuous', overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 20, elevation: 12,
  },
  grabber: { width: 38, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 10 },
  header: {
    alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator,
  },
  title: { textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  closeBtn: {
    position: 'absolute', right: 14, top: 18, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.fill,
  },
  closeText: { fontSize: 20, lineHeight: 22, color: colors.ink },
  done: { textAlign: 'right', color: colors.rose, fontSize: 17, fontWeight: '700' },
  list: { padding: 16, gap: 16, flexGrow: 1 },
  section: { fontSize: 15, fontWeight: '600', color: colors.ink, marginTop: 4 },
  comment: { flexDirection: 'row', gap: 10 },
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
  sendText: { color: colors.rose, fontWeight: '600', fontSize: 16 },
}));
