import AsyncStorage from '@react-native-async-storage/async-storage';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { createStyles, useTheme } from '../theme';
import { FadeIn, PressableScale } from './Motion';

const KEY = 'baddies.tutorialSeen.v1';
/** Shown already in this run of the app (Home can mount more than once before storage answers). */
let shownThisRun = false;

/** One card per part of the app, in tab-bar order. */
const PAGES: { icon: SymbolViewProps['name']; tint: string; bg: string; where: string; title: string; body: string }[] = [
  {
    icon: { ios: 'square.grid.2x2.fill', android: 'grid_view', web: 'grid_view' },
    tint: '#E5508A', bg: '#FCE9F1',
    where: 'Home',
    title: 'Your day at a glance',
    body: 'Tick off your skincare routine, log your makeup, and watch your streak and routine score grow.',
  },
  {
    icon: { ios: 'faceid', android: 'face', web: 'face' },
    tint: '#D97706', bg: '#FDF1E2',
    where: 'Glam',
    title: 'Try looks on your face',
    body: 'Makeup shows any look step by step on your selfie. Natural scores your bare skin and what would improve it.',
  },
  {
    icon: { ios: 'bag.fill', android: 'shopping_bag', web: 'shopping_bag' },
    tint: '#0F9D8A', bg: '#E3F5F1',
    where: 'Products',
    title: 'Everything you own',
    body: 'Rate and rank your products, find shades for your undertone, and get a nudge before they expire.',
  },
  {
    icon: { ios: 'person.crop.circle.fill', android: 'account_circle', web: 'account_circle' },
    tint: '#8B5CF6', bg: '#F1EBFE',
    where: 'Profile',
    title: 'You, at a glance',
    body: 'Your scores, trophies, daily log and the products you use, plus your invite code to share.',
  },
  {
    icon: { ios: 'plus', android: 'add', web: 'add' },
    tint: '#0D0D0D', bg: '#F2F2F2',
    where: 'The + button',
    title: 'Log or share in a tap',
    body: 'Snap a photo to log today’s skin or makeup, then share it if you like.',
  },
];

/** A short walkthrough of the tabs, shown once, the first time someone lands in the app. */
export function FirstRunTutorial() {
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);

  // Wait until Home has finished appearing: a sheet asked for mid-transition is silently dropped by iOS.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v === 'yes' || shownThisRun) return;
        timer = setTimeout(() => {
          // Counted as seen the moment it opens, so closing the app partway through never brings it back.
          shownThisRun = true;
          AsyncStorage.setItem(KEY, 'yes').catch(() => {});
          setOpen(true);
        }, 900);
      })
      .catch(() => {});
    return () => clearTimeout(timer);
  }, []);

  const done = () => setOpen(false);
  const last = page === PAGES.length - 1;
  const p = PAGES[page];

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={done}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Pressable onPress={done} hitSlop={10} style={styles.skip} accessibilityRole="button">
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
          <FadeIn key={page} distance={10} style={styles.page}>
            <View style={[styles.icon, { backgroundColor: p.bg }]}>
              <SymbolView name={p.icon} size={30} tintColor={p.tint} />
            </View>
            <Text style={styles.where}>{p.where.toUpperCase()}</Text>
            <Text style={styles.title}>{p.title}</Text>
            <Text style={styles.body}>{p.body}</Text>
          </FadeIn>
          <View style={styles.dots}>
            {PAGES.map((_, i) => (
              <View key={i} style={[styles.dot, i === page && { backgroundColor: colors.rose, width: 20 }]} />
            ))}
          </View>
          <PressableScale style={styles.next} onPress={() => (last ? done() : setPage(page + 1))} accessibilityRole="button">
            <Text style={styles.nextText}>{last ? 'Let’s go' : 'Next'}</Text>
          </PressableScale>
          <Text style={styles.count}>
            {page + 1} of {PAGES.length}
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = createStyles((colors) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', paddingHorizontal: 20 },
  card: { backgroundColor: colors.bg, borderRadius: 36, borderCurve: 'continuous', padding: 26, paddingTop: 44 },
  skip: { position: 'absolute', top: 22, right: 24, zIndex: 1 },
  skipText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  page: { alignItems: 'center' },
  icon: { width: 64, height: 64, borderRadius: 20, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  where: { color: colors.rose, fontSize: 12, fontWeight: '800', letterSpacing: 1.4, marginTop: 20 },
  title: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.4, marginTop: 6, textAlign: 'center' },
  body: { color: colors.muted, fontSize: 16, lineHeight: 23, marginTop: 8, minHeight: 69, textAlign: 'center' },
  dots: { flexDirection: 'row', alignSelf: 'center', gap: 6, marginTop: 22, marginBottom: 18 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.line },
  next: { backgroundColor: colors.rose, borderRadius: 999, paddingVertical: 16, alignItems: 'center' },
  nextText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  count: { color: colors.tertiary, fontSize: 12, textAlign: 'center', marginTop: 10 },
}));
