import Constants from 'expo-constants';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { createStyles, useTheme } from '../theme';

export type FeedbackKind = 'bug' | 'suggestion' | 'other';
type Kind = FeedbackKind;
const KINDS: { kind: Kind; label: string; hint: string }[] = [
  { kind: 'bug', label: 'Something’s broken', hint: 'What happened, and what were you doing just before?' },
  { kind: 'suggestion', label: 'A suggestion', hint: 'What would you like Baddies to do, or do better?' },
  { kind: 'other', label: 'Something else', hint: 'Tell us anything.' },
];
const MAX = 2000;

/** Settings → Report a problem / Suggest a feature: sends a note to the feedback table, read in the Supabase dashboard. */
export function ReportProblemScreen({ email, initialKind = 'bug', onClose }: { email?: string; initialKind?: Kind; onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [kind, setKind] = useState<Kind>(initialKind);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const text = message.trim();

  const send = async () => {
    if (!text || sending) return;
    setSending(true);
    const { error } = await supabase.from('feedback').insert({
      kind,
      message: text,
      email: email ?? null,
      app_version: Constants.expoConfig?.version ?? null,
      device: `${Platform.OS} ${Platform.Version}`,
    });
    setSending(false);
    if (error) {
      Alert.alert('Couldn’t send', 'Check your connection and try again.');
      return;
    }
    Alert.alert('Thanks for telling us', 'We read every message and use them to fix and improve Baddies.', [
      { text: 'Done', onPress: onClose },
    ]);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <Text style={styles.title}>{kind === 'suggestion' ? 'Suggest a feature' : 'Report a problem'}</Text>
        <Pressable style={styles.close} onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={14} weight="bold" tintColor={colors.ink} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={styles.sub}>Found a bug or have a suggestion? Tell us and we’ll look into it.</Text>

        <Text style={styles.label}>What’s it about?</Text>
        <View style={styles.kinds}>
          {KINDS.map((k) => {
            const on = k.kind === kind;
            return (
              <Pressable
                key={k.kind}
                onPress={() => setKind(k.kind)}
                style={[styles.kind, on && styles.kindOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.kindText, on && styles.kindTextOn]}>{k.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Details</Text>
        <TextInput
          style={styles.input}
          value={message}
          onChangeText={setMessage}
          placeholder={KINDS.find((k) => k.kind === kind)?.hint}
          placeholderTextColor={colors.tertiary}
          multiline
          maxLength={MAX}
          textAlignVertical="top"
          autoFocus
        />
        <Text style={styles.count}>{message.length} / {MAX}</Text>

        <Pressable
          onPress={send}
          disabled={!text || sending}
          style={({ pressed }) => [styles.send, (!text || sending) && styles.sendOff, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
        >
          {sending ? <ActivityIndicator color="#fff" /> : <Text style={styles.sendText}>Send</Text>}
        </Pressable>
        <Text style={styles.fine}>We include your app version and device so we can reproduce the problem.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = createStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 6 },
  title: { fontSize: 30, fontWeight: '600', color: colors.ink, letterSpacing: -0.6 },
  close: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 20, paddingBottom: 40 },
  sub: { fontSize: 15, color: colors.muted, lineHeight: 21, marginTop: 6 },
  label: { fontSize: 15, color: colors.ink, fontWeight: '600', marginTop: 24, marginBottom: 10, marginLeft: 4 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kind: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.fill },
  kindOn: { backgroundColor: colors.ink },
  kindText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  kindTextOn: { color: colors.bg },
  input: {
    minHeight: 160, borderRadius: 16, backgroundColor: colors.fill, padding: 14, paddingTop: 14,
    fontSize: 16, lineHeight: 22, color: colors.ink,
  },
  count: { fontSize: 12, color: colors.tertiary, textAlign: 'right', marginTop: 6 },
  send: { height: 54, borderRadius: 27, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  sendOff: { backgroundColor: colors.disabled },
  sendText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  fine: { fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 12, lineHeight: 17 },
}));
