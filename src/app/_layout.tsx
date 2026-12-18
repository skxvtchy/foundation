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
import { ReminderSync } from '../components/ReminderSync';
import { UsernameSync } from '../components/UsernameSync';
import { ThemeProvider, useTheme } from '../theme';
import { useWebStyles } from '../webStyles';

// Keep the native splash up until data and fonts are ready.
SplashScreen.preventAutoHideAsync().catch(() => {});

// The website is the waitlist plus the legal pages; the app itself only runs on phones.
const isWeb = Platform.OS === 'web';
// On the website any app URL (/, /settings, …) shows the waitlist instead.
const webRedirect = isWeb ? { name: 'waitlist' } : undefined;

function RootStack() {
  const { colors, scheme } = useTheme();
  useWebStyles(colors, scheme);
  const { loaded } = useApp();
  const { session, ready, devSkipped } = useAuth();
  const subscription = useSubscription();
  const [fontsLoaded] = useFonts({ Pacifico_400Regular });
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  if (!loaded || !fontsLoaded || !ready || !subscription.ready) return null;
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
        // Swipe from the left edge to go back on every pushed page; Android slides the same way.
        gestureEnabled: true,
        animation: 'slide_from_right',
      }}
    >
      {/* Web: the first screen anyone lands on, whatever the URL. */}
      <Stack.Protected guard={isWeb}>
        <Stack.Screen name="waitlist" />
      </Stack.Protected>
      <Stack.Protected guard={app && signedIn} redirectTo={webRedirect}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="undertone" />
        <Stack.Screen name="entry" />
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
        <Stack.Screen name="people" />
        {/* Search fades in over the feed. */}
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
        <Stack.Screen name="share" />
        <Stack.Screen name="history" />
        <Stack.Screen name="user/[username]" />
        <Stack.Screen name="edit-profile" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={app && !signedIn} redirectTo={webRedirect}>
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
    <ReminderSync />
    <UsernameSync />
    {!splashDone && !isWeb && <AnimatedSplash onDone={finishSplash} />}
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
