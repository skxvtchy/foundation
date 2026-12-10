import { Pacifico_400Regular, useFonts } from '@expo-google-fonts/pacifico';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppDataProvider, useApp } from '../AppDataContext';
import { AnimatedSplash } from '../components/AnimatedSplash';
import { colors } from '../theme';

// Keep the native splash up until data and fonts are ready.
SplashScreen.preventAutoHideAsync().catch(() => {});

function RootStack() {
  const { loaded } = useApp();
  const [fontsLoaded] = useFonts({ Pacifico_400Regular });
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  if (!loaded || !fontsLoaded) return null;
  return (
    <>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
      <Stack.Screen name="undertone" />
      <Stack.Screen name="entry" />
    </Stack>
    {!splashDone && <AnimatedSplash onDone={finishSplash} />}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppDataProvider>
        <RootStack />
        <StatusBar style="dark" />
      </AppDataProvider>
    </SafeAreaProvider>
  );
}
