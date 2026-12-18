import { Pacifico_400Regular, useFonts } from '@expo-google-fonts/pacifico';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppDataProvider, useApp } from '../AppDataContext';
import { AuthProvider, useAuth } from '../AuthContext';
import { SocialProvider } from '../SocialContext';
import { SubscriptionProvider, useSubscription } from '../SubscriptionContext';
import { AnimatedSplash } from '../components/AnimatedSplash';
import { ReminderSync } from '../components/ReminderSync';
import { colors } from '../theme';

// Keep the native splash up until data and fonts are ready.
SplashScreen.preventAutoHideAsync().catch(() => {});

function RootStack() {
  const { loaded } = useApp();
  const { session, ready, devSkipped } = useAuth();
  const subscription = useSubscription();
  const [fontsLoaded] = useFonts({ Pacifico_400Regular });
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  if (!loaded || !fontsLoaded || !ready || !subscription.ready) return null;
  // Everyone starts at create-account / sign-in, then onboarding. Before Supabase is set up,
  // the sign-in screen offers a development-only way past it.
  const signedIn = !!session || devSkipped;
  return (
    <>
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        // Swipe from the left edge to go back on every pushed page; Android slides the same way.
        gestureEnabled: true,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="undertone" />
        <Stack.Screen name="entry" />
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
        <Stack.Screen name="people" />
        {/* Search fades in over the feed. */}
        <Stack.Screen name="search" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="profile" />
        <Stack.Screen name="share" />
        <Stack.Screen name="user/[username]" />
        <Stack.Screen name="edit-profile" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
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
          <SocialProvider>
            <AppDataProvider>
              <RootStack />
              <StatusBar style="dark" />
            </AppDataProvider>
          </SocialProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
