import { Link, router } from 'expo-router';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { LegalSection } from '../data/legal';
import { LEGAL_UPDATED, SUPPORT_EMAIL } from '../legal';
import { createStyles, scriptFont, useTheme } from '../theme';
import { Screen } from './Screen';

const isWeb = Platform.OS === 'web';

/** A Terms of Use / Privacy Policy page: a screen in the app and a page on the website. */
export function LegalPage({ title, sections }: { title: string; sections: LegalSection[] }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.top}>
            {isWeb ? (
              <Link href="/" style={styles.logo}>Baddies</Link>
            ) : (
              <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
                <Text style={[styles.back, { color: colors.rose }]}>‹ Back</Text>
              </Pressable>
            )}
          </View>
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          <Text style={styles.updated}>Last updated {LEGAL_UPDATED}</Text>
          {sections.map((s, i) => (
            <View key={s.heading} style={styles.section}>
              <Text style={styles.heading} accessibilityRole="header">{`${i + 1}. ${s.heading}`}</Text>
              {s.body.map((p) => (
                <Text key={p.slice(0, 40)} style={styles.body}>{p}</Text>
              ))}
            </View>
          ))}
          <View style={styles.section}>
            <Text style={styles.heading} accessibilityRole="header">Contact</Text>
            <Text style={styles.body}>
              {SUPPORT_EMAIL
                ? `Questions about this page or your data? Email us at ${SUPPORT_EMAIL}.`
                : 'Questions about this page or your data? Contact us from Settings in the Baddies app.'}
            </Text>
          </View>
          <View style={styles.footer}>
            <Link href="/terms" style={styles.footerLink}>Terms of Use</Link>
            <Text style={styles.dot}>·</Text>
            <Link href="/privacy" style={styles.footerLink}>Privacy Policy</Link>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  scroll: { paddingHorizontal: 20, paddingBottom: 48 },
  column: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  top: { height: 56, justifyContent: 'center' },
  logo: { fontFamily: scriptFont, fontSize: 28, color: colors.rose },
  back: { fontSize: 17, fontWeight: '600' },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '800', color: colors.ink, letterSpacing: -0.8, marginTop: 8 },
  updated: { fontSize: 14, color: colors.muted, marginTop: 6, marginBottom: 8 },
  section: { marginTop: 22 },
  heading: { fontSize: 18, fontWeight: '700', color: colors.ink, marginBottom: 8 },
  body: { fontSize: 15, lineHeight: 23, color: colors.ink, marginBottom: 10 },
  footer: { flexDirection: 'row', gap: 8, marginTop: 32, alignItems: 'center' },
  footerLink: { fontSize: 14, color: colors.rose, fontWeight: '600' },
  dot: { color: colors.tertiary },
}));
