import { router } from 'expo-router';
import { ComponentRef, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { Image } from '../components/CachedImage';
import { GlassIconButton } from '../components/GlassIconButton';
import { PressableScale } from '../components/Motion';
import { Screen } from '../components/Screen';
import { daysBetween } from '../dates';
import { useSocial } from '../SocialContext';
import { createStyles, radius, useTheme } from '../theme';

/** Post your first and latest skin photos to the feed as a before/after. */
export default function ShareProgressRoute() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { entries } = useApp();
  const { me, createPost } = useSocial();
  const photos = entries.filter((e) => e.photoUri && !e.lookId);
  const first = photos[photos.length - 1];
  const latest = photos[0];
  const weeks = first && latest ? Math.max(0, Math.round(daysBetween(first.date, latest.date) / 7)) : 0;
  const [caption, setCaption] = useState(weeks > 0 ? `${weeks} week${weeks === 1 ? '' : 's'} of skincare` : 'My skin progress');
  const [posting, setPosting] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const post = async () => {
    if (!first?.photoUri || !latest?.photoUri || posting) return;
    setPosting(true);
    try {
      await createPost({ kind: 'progress', caption, productIds: [], score: null, photoUri: latest.photoUri, beforeUri: first.photoUri });
      close();
    } catch (e) {
      Alert.alert('Couldn’t share', e instanceof Error ? e.message : String(e));
    } finally {
      setPosting(false);
    }
  };

  if (!first?.photoUri || !latest?.photoUri || first.id === latest.id) {
    return (
      <Screen>
        <View style={styles.bar}>
          <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={40} onPress={close} accessibilityLabel="Back" />
        </View>
        <Text style={styles.empty}>Add at least two skin photos on different days to share your progress.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.bar}>
          <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={40} onPress={close} accessibilityLabel="Back" />
          <Text style={styles.barTitle}>Share progress</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView ref={scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <View style={styles.pair}>
            {[
              { label: 'BEFORE', uri: first.photoUri },
              { label: 'AFTER', uri: latest.photoUri },
            ].map((p) => (
              <View key={p.label} style={{ flex: 1 }}>
                <Image source={{ uri: p.uri }} style={styles.img} />
                <Text style={styles.tag}>{p.label}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.label}>Caption</Text>
          <TextInput
            value={caption}
            onChangeText={setCaption}
            placeholder="How’s your skin doing?"
            placeholderTextColor={colors.tertiary}
            multiline
            maxLength={500}
            style={styles.input}
            onFocus={() => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 250)}
          />
          {!me && <Text style={styles.note}>Sign in to the community to post. You can still share it elsewhere.</Text>}
        </ScrollView>
        <View style={styles.footer}>
          <PressableScale
            style={styles.secondary}
            onPress={() => Share.share({ url: latest.photoUri!, message: caption }).catch(() => {})}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>Elsewhere</Text>
          </PressableScale>
          <PressableScale style={[styles.primary, (!me || posting) && { opacity: 0.5 }]} disabled={!me || posting} onPress={post} accessibilityRole="button">
            {posting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Post to feed</Text>}
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  barTitle: { fontSize: 16, fontWeight: '600', color: colors.ink },
  body: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 120 },
  pair: { flexDirection: 'row', gap: 8 },
  img: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius, borderCurve: 'continuous', backgroundColor: colors.line },
  tag: {
    position: 'absolute', left: 10, top: 10, fontSize: 11, fontWeight: '700', color: '#fff', backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 999, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, letterSpacing: 0.3,
  },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: 22, marginBottom: 8 },
  input: {
    minHeight: 90, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 14,
    fontSize: 16, color: colors.ink, textAlignVertical: 'top',
  },
  note: { fontSize: 13, color: colors.muted, marginTop: 12 },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center', paddingHorizontal: 32, marginTop: 80, lineHeight: 21 },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8 },
  secondary: {
    height: 56, paddingHorizontal: 22, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
    alignItems: 'center', justifyContent: 'center',
  },
  secondaryText: { fontSize: 16, fontWeight: '600', color: colors.ink },
  primary: { flex: 1, height: 56, borderRadius: 999, backgroundColor: colors.inverse, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
}));
