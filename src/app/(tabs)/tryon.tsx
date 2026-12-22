import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { SymbolView } from 'expo-symbols';
import { ScrollView, Text, View } from 'react-native';
import { useApp } from '../../AppDataContext';
import { GlamHistory } from '../../components/GlamHistory';
import { GlowUpCard } from '../../components/GlowUpCard';
import { FadeIn, PressableScale, Pulse } from '../../components/Motion';
import { Screen } from '../../components/Screen';
import { kindOf } from '../../entryKind';
import { savedAt } from '../../uploads';
import { TryOnScreen } from '../../screens/TryOnScreen';
import { useSubscription } from '../../SubscriptionContext';
import { createStyles, useTheme } from '../../theme';

export default function TryOnRoute() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { profile, saveEntry, setProfile, entries, customProducts } = useApp();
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
        <ScrollView contentContainerStyle={styles.locked}>
          <FadeIn style={styles.hero}>
            <Pulse style={styles.heroIcon}>
              <SymbolView name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }} size={34} tintColor={colors.rose} fallback={null} />
            </Pulse>
            <Text style={styles.title}>Glam is part of Baddies Premium</Text>
            <Text style={styles.sub}>Try any look on your own face, step by step.</Text>
          </FadeIn>
          <FadeIn delay={100}>
            <PressableScale style={styles.btn} onPress={() => router.push('/paywall')} accessibilityRole="button">
              <SymbolView name={{ ios: 'lock.open.fill', android: 'lock_open', web: 'lock_open' }} size={16} tintColor="#fff" fallback={null} />
              <Text style={styles.btnText}>Unlock Glam</Text>
            </PressableScale>
          </FadeIn>
          {/* What they already have stays theirs: the glow-up scan and anything made of them */}
          <GlowUpCard />
          <View style={{ alignSelf: 'stretch' }}>
            <GlamHistory title="Your glow-up and looks" everything quiet />
          </View>
        </ScrollView>
      </Screen>
    );
  }
  // Your photo: the newest skincare photo, unless you've picked a selfie since.
  const skincare = entries.filter((e) => e.photoUri && kindOf(e, customProducts) === 'skincare').map((e) => e.photoUri!);
  const latest = skincare[0] && savedAt(skincare[0]) >= savedAt(profile.selfieUri) ? skincare[0] : (profile.selfieUri ?? skincare[0]);
  return (
    <Screen tab>
      <TryOnScreen
        profile={profile}
        onSaveToJournal={saveEntry}
        onAiConsent={(aiPhotoConsent) => setProfile({ ...profile, aiPhotoConsent })}
        latestPhotoUri={latest}
        pastPhotos={skincare}
        onNewSelfie={(selfieUri) => setProfile({ ...profile, selfieUri })}
        onUndertone={(undertone) => setProfile({ ...profile, undertone })}
      />
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  locked: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 32 },
  hero: { alignItems: 'center' },
  heroIcon: {
    width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.roseSoft, marginBottom: 20,
  },
  title: { fontSize: 22, fontWeight: '600', color: colors.ink, textAlign: 'center', letterSpacing: -0.3 },
  sub: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 21 },
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 24, backgroundColor: colors.inverse,
    borderRadius: 999, paddingHorizontal: 28, paddingVertical: 15,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
}));
