import { Pacifico_400Regular, useFonts } from '@expo-google-fonts/pacifico';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppDataProvider, useApp } from '../AppDataContext';
import { AuthProvider, useAuth } from '../AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { SubscriptionProvider, useSubscription } from '../SubscriptionContext';
import { AnimatedSplash } from '../components/AnimatedSplash';
import { ReminderSync } from '../components/ReminderSync';
import { colors } from '../theme';

// Keep the native splash up until data and fonts are ready.
SplashScreen.preventAutoHideAsync().catch(() => {});

function RootStack() {
  const { loaded } = useApp();
  const { session, ready } = useAuth();
  const subscription = useSubscription();
  const [fontsLoaded] = useFonts({ Pacifico_400Regular });
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  if (!loaded || !fontsLoaded || !ready || !subscription.ready) return null;
  // Until Supabase keys are in .env, skip the sign-in gate so the app stays usable.
  const signedIn = !isSupabaseConfigured || !!session;
  return (
    <>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="undertone" />
        <Stack.Screen name="entry" />
        <Stack.Screen name="paywall" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" options={{ gestureEnabled: false }} />
      </Stack.Protected>
    </Stack>
    <ReminderSync />
    {!splashDone && <AnimatedSplash onDone={finishSplash} />}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <SubscriptionProvider>
          <AppDataProvider>
            <RootStack />
            <StatusBar style="dark" />
          </AppDataProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
