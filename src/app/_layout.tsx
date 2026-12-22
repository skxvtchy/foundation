import { Pacifico_400Regular, useFonts } from '@expo-google-fonts/pacifico';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppDataProvider, useApp } from '../AppDataContext';
import { AuthProvider, useAuth } from '../AuthContext';
import { SocialProvider } from '../SocialContext';
import { SubscriptionProvider, useSubscription } from '../SubscriptionContext';
import { AnimatedSplash } from '../components/AnimatedSplash';
import { AppDataSync } from '../components/AppDataSync';
import { OnboardingFinisher } from '../components/OnboardingFinisher';
import { ReminderSync } from '../components/ReminderSync';
import { RatingSync } from '../components/RatingSync';
import { UpdatePrompt } from '../components/UpdatePrompt';
import { UsernameSync } from '../components/UsernameSync';
import { ThemeProvider, useTheme } from '../theme';
import { useWebStyles } from '../webStyles';

// Keep the native splash up until data and fonts are ready.
SplashScreen.preventAutoHideAsync().catch(() => {});

// The website is the waitlist plus the legal pages; the app itself only runs on phones.
const isWeb = Platform.OS === 'web';
// On the website any app URL (/, /settings, …) shows the waitlist instead.
const webRedirect = isWeb ? { name: 'waitlist' } : undefined;
// In the app every blocked screen must name where to go. Without a `redirectTo`, Expo Router falls back
// to the first route that has no guard at all, which is Terms, so signed-out launches opened on Terms.
const signedOutRedirect = isWeb ? webRedirect : { name: 'sign-in' };
const signedInRedirect = isWeb ? webRedirect : { name: '(tabs)' };

function RootStack() {
  const { colors, scheme } = useTheme();
  useWebStyles(colors, scheme);
  const { loaded } = useApp();
  const { session, ready, devSkipped } = useAuth();
  const subscription = useSubscription();
  const [fontsLoaded] = useFonts({ Pacifico_400Regular });
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  // Hold the first render until everything is ready (the splash covers it). After that, never unmount
  // the navigator: signing up mid-onboarding starts a fresh subscription check, and returning null then
  // blanked the screen and threw away the onboarding progress, landing people back at its start.
  const [booted, setBooted] = useState(false);
  const allReady = loaded && fontsLoaded && ready && subscription.ready;
  if (allReady && !booted) setBooted(true);
  if (!booted && !allReady) return null;
  // Everyone starts at the welcome screen: "Get started" runs onboarding, which ends by creating
  // the account. Before Supabase is set up, the welcome screen offers a development-only way past it.
  const signedIn = !!session || devSkipped;
  const app = !isWeb;
  return (
    <>
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        // Swipe left to right anywhere on a pushed page (not just the edge) to go back; Android slides the same way.
        gestureEnabled: true,
        fullScreenGestureEnabled: true,
        animation: 'slide_from_right',
      }}
    >
      {/* Web: the first screen anyone lands on, whatever the URL. */}
      <Stack.Protected guard={isWeb}>
        <Stack.Screen name="waitlist" />
      </Stack.Protected>
      <Stack.Protected guard={app && signedIn} redirectTo={signedOutRedirect}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="undertone" />
        <Stack.Screen name="entry" />
        {/* Full screen, edge to edge, slides up; no swipe-down to dismiss. Leaving: cancel Apple's sheet, then the gift's X. */}
        <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false, statusBarHidden: true, autoHideHomeIndicator: true }} />
        {/* After onboarding's paywall: their selfie with clearer skin, for Premium or 3 friends joining. */}
        <Stack.Screen name="glow-up" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="people" />
        {/* Search fades in over the feed. */}
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
        <Stack.Screen name="share" />
        <Stack.Screen name="history" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="routine" />
        <Stack.Screen name="reminders" />
        {/* A native bottom sheet you can drag down to close */}
        <Stack.Screen
          name="skin-profile"
          options={{ presentation: "formSheet", sheetAllowedDetents: [0.92], sheetGrabberVisible: true, sheetCornerRadius: 38, fullScreenGestureEnabled: false }}
        />
        <Stack.Screen name="progress" />
        <Stack.Screen name="plan" />
        <Stack.Screen name="product/[id]" />
        <Stack.Screen name="post/[id]" />
        <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="user/[username]" />
        <Stack.Screen name="edit-profile" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="report-problem" options={{ presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={app && !signedIn} redirectTo={signedInRedirect}>
        <Stack.Screen name="sign-in" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      {/* Open to everyone: new people answer the questions first and create their account at the end. */}
      <Stack.Protected guard={app} redirectTo={webRedirect}>
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      {/* Open everywhere: linked from the paywall, onboarding, Settings, the website and the App Store. */}
      <Stack.Screen name="terms" />
      <Stack.Screen name="privacy" />
    </Stack>
    <OnboardingFinisher />
    <ReminderSync />
    <RatingSync />
    <AppDataSync />
    <UsernameSync />
    {!splashDone && !isWeb && <AnimatedSplash onDone={finishSplash} />}
    {splashDone && <UpdatePrompt />}
    </>
  );
}

function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  return (
    <ThemeProvider>
    <SafeAreaProvider>
      <AuthProvider>
        <SubscriptionProvider>
          <SocialProvider>
            <AppDataProvider>
              <RootStack />
              <ThemedStatusBar />
            </AppDataProvider>
          </SocialProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </SafeAreaProvider>
    </ThemeProvider>
  );
}
