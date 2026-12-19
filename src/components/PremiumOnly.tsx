import { router } from 'expo-router';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSubscription } from '../SubscriptionContext';
import { createStyles, useTheme } from '../theme';
import { PressableScale } from './Motion';
import { Screen } from './Screen';

/** Shows `children` to Premium members; everyone else sees what it is and a way to unlock it. */
export function PremiumOnly({
  children, icon, title, body,
}: { children: ReactNode; icon: SymbolViewProps['name']; title: string; body: string }) {
  const { active, setDevPremium } = useSubscription();
  const { colors } = useTheme();
  const styles = useStyles();
  if (active) return <>{children}</>;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <Screen>
      <View style={styles.top}>
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
          <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={18} tintColor={colors.ink} />
        </Pressable>
      </View>
      <View style={styles.body}>
        <View style={styles.badge}>
          <SymbolView name={icon} size={30} tintColor={colors.rose} />
        </View>
        <View style={styles.pill}>
          <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={11} tintColor={colors.rose} />
          <Text style={styles.pillText}>Premium</Text>
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.text}>{body}</Text>
      </View>
      <View style={styles.footer}>
        <PressableScale style={styles.primary} onPress={() => router.push('/paywall')} accessibilityRole="button">
          <Text style={styles.primaryText}>Unlock with Premium</Text>
        </PressableScale>
        {setDevPremium && (
          <Pressable onPress={() => setDevPremium(true)} style={styles.dev} accessibilityRole="button">
            <Text style={styles.devText}>Preview as Premium (development only)</Text>
          </Pressable>
        )}
      </View>
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  top: { paddingHorizontal: 20, paddingVertical: 12 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 60 },
  badge: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.roseSoft },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 18, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 999, backgroundColor: colors.roseTint,
  },
  pillText: { fontSize: 12, fontWeight: '600', color: colors.rose },
  title: { fontSize: 26, fontWeight: '600', color: colors.ink, marginTop: 12, textAlign: 'center', letterSpacing: -0.3 },
  text: { fontSize: 15, color: colors.muted, lineHeight: 21, marginTop: 8, textAlign: 'center' },
  footer: { paddingHorizontal: 20, paddingBottom: 12 },
  primary: { height: 56, borderRadius: 999, backgroundColor: colors.inverse, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  dev: { alignSelf: 'center', paddingVertical: 12 },
  devText: { fontSize: 13, color: colors.muted },
}));
