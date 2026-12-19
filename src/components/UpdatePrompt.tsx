import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Modal, Platform, Pressable, Text, View } from 'react-native';
import { UpdateStatus, appVersion, checkForUpdate } from '../appUpdate';
import { createStyles, useTheme } from '../theme';
import { PressableScale } from './Motion';

/** The "update available" version someone chose "Not now" for, so it isn't asked again. */
const DISMISSED_KEY = 'foundation.update.dismissed';

/** Where Update goes when app_config has no store_url: the store page for this app, if we know it. */
function fallbackStoreUrl(): string | null {
  if (Platform.OS === 'ios') return Constants.expoConfig?.ios?.appStoreUrl ?? null;
  const pkg = Constants.expoConfig?.android?.package;
  return pkg ? `https://play.google.com/store/apps/details?id=${pkg}` : null;
}

/**
 * Asks people to update, based on the `app_config` table in Supabase. Checked on launch and each
 * time the app comes back to the foreground. Below min_version it blocks the app; below
 * latest_version it shows a prompt they can dismiss (once per version).
 */
export function UpdatePrompt() {
  const { colors } = useTheme();
  const styles = useStyles();
  const [status, setStatus] = useState<UpdateStatus>({ kind: 'none' });
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let live = true;
    AsyncStorage.getItem(DISMISSED_KEY)
      .then((v) => live && setDismissed(v))
      .catch(() => {});
    const check = () =>
      checkForUpdate()
        .then((s) => live && setStatus(s))
        .catch(() => {}); // Offline: never block on it.
    void check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, []);

  const dismiss = useCallback(() => {
    if (status.kind !== 'available') return;
    setDismissed(status.latest);
    AsyncStorage.setItem(DISMISSED_KEY, status.latest).catch(() => {});
  }, [status]);

  if (status.kind === 'none') return null;
  if (status.kind === 'available' && dismissed === status.latest) return null;

  const required = status.kind === 'required';
  const url = status.storeUrl || fallbackStoreUrl();
  const store = Platform.OS === 'ios' ? 'the App Store' : 'Google Play';
  const open = () => {
    if (url) Linking.openURL(url).catch(() => {});
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={required ? () => {} : dismiss}>
      <View style={[styles.backdrop, required && { backgroundColor: colors.bg }]}>
        <View style={[styles.card, required && styles.cardRequired]} accessibilityViewIsModal>
          <View style={styles.icon}>
            <SymbolView
              name={{ ios: 'arrow.down.app.fill', android: 'system_update', web: 'system_update' }}
              size={30}
              tintColor={colors.rose}
              fallback={null}
            />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {required ? 'Time to update Baddies' : 'A new version is here'}
          </Text>
          <Text style={styles.body}>
            {status.message ||
              (required
                ? `This version of Baddies is no longer supported. Update to keep using the app.`
                : `Baddies ${status.latest} has fixes and new features. Update from ${store} to get them.`)}
          </Text>
          <Text style={styles.version}>
            You have {appVersion} · Latest {status.latest}
          </Text>

          {url ? (
            <PressableScale style={styles.primary} onPress={open} accessibilityRole="button">
              <Text style={styles.primaryText}>Update now</Text>
            </PressableScale>
          ) : (
            <Text style={styles.hint}>Open {store} and update Baddies from there.</Text>
          )}
          {!required && (
            <Pressable onPress={dismiss} hitSlop={8} style={styles.secondary} accessibilityRole="button">
              <Text style={styles.secondaryText}>Not now</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const useStyles = createStyles((colors) => ({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: 'rgba(0,0,0,0.45)' },
  card: {
    width: '100%', maxWidth: 360, alignItems: 'center', backgroundColor: colors.card, borderRadius: 28, borderCurve: 'continuous',
    paddingHorizontal: 24, paddingTop: 28, paddingBottom: 20,
  },
  cardRequired: { backgroundColor: 'transparent' },
  icon: {
    width: 64, height: 64, borderRadius: 20, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.roseSoft, marginBottom: 16,
  },
  title: { fontSize: 22, fontWeight: '600', color: colors.ink, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 21, color: colors.muted, textAlign: 'center', marginTop: 8 },
  version: { fontSize: 12, color: colors.muted, marginTop: 10, fontVariant: ['tabular-nums'] },
  primary: {
    alignSelf: 'stretch', marginTop: 22, backgroundColor: colors.rose, borderRadius: 999, paddingVertical: 15, alignItems: 'center',
  },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  hint: { marginTop: 20, fontSize: 14, color: colors.ink, textAlign: 'center', fontWeight: '600' },
  secondary: { marginTop: 14, paddingVertical: 4 },
  secondaryText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
}));
