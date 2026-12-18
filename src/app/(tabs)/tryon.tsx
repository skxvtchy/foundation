import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../AppDataContext';
import { Screen } from '../../components/Screen';
import { TryOnScreen } from '../../screens/TryOnScreen';
import { useSubscription } from '../../SubscriptionContext';
import { colors } from '../../theme';

export default function TryOnRoute() {
  const { profile, saveEntry, setProfile } = useApp();
  const { active } = useSubscription();
  // Glam is a subscription feature: each time it's opened without one, offer the subscription.
  // Skip the refocus that happens when the paywall is closed, or it would reopen straight away.
  const justAsked = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (active) return;
      if (justAsked.current) {
        justAsked.current = false;
        return;
      }
      justAsked.current = true;
      router.push('/paywall');
    }, [active]),
  );
  if (!profile) return null;
  if (!active) {
    return (
      <Screen tab>
        <View style={styles.locked}>
          <Text style={styles.emoji}>✨</Text>
          <Text style={styles.title}>Glam is part of Baddies Premium</Text>
          <Text style={styles.sub}>Try any look on your own face, step by step.</Text>
          <Pressable style={styles.btn} onPress={() => router.push('/paywall')} accessibilityRole="button">
            <Text style={styles.btnText}>Unlock Glam</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }
  return (
    <Screen tab>
      <TryOnScreen
        profile={profile}
        onSaveToJournal={saveEntry}
        onAiConsent={(aiPhotoConsent) => setProfile({ ...profile, aiPhotoConsent })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  locked: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  emoji: { fontSize: 44 },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  sub: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  btn: { marginTop: 16, backgroundColor: colors.ink, borderRadius: 999, paddingHorizontal: 28, paddingVertical: 14 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
