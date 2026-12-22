import { router } from 'expo-router';
import { Image } from '../../components/CachedImage';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../../AppDataContext';
import { Avatar } from '../../components/Avatar';
import { RateTodayCard, StarBadge, TopDays } from '../../components/DayRating';
import { FirstRunTutorial } from '../../components/FirstRunTutorial';
import { FadeIn, PressableScale } from '../../components/Motion';
import { ProductThumb } from '../../components/ProductThumb';
import { RoutineCard } from '../../components/RoutineCard';
import { Screen } from '../../components/Screen';
import { SkinCharts } from '../../components/SkinCharts';
import { SkinScoreCard } from '../../components/SkinScoreCard';
import { findProduct } from '../../data/products';
import { addDays, today } from '../../dates';
import { planFor } from '../../plan';
import { JournalScreen } from '../../screens/JournalScreen';
import { useSocial } from '../../SocialContext';
import { useSubscription } from '../../SubscriptionContext';
import { createStyles, radius, useTheme } from '../../theme';
import { JournalEntry, productUsage } from '../../useAppData';
import { useCaptureToday } from '../../useCaptureToday';

import { SKINCARE, kindOf } from '../../entryKind';
type Mode = 'skin' | 'makeup';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

/** Home: today's routine, your skin score, your next scan and plan, then your history. */
export default function HomeRoute() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { profile, entries, customProducts, saveEntry } = useApp();
  const { me } = useSocial();
  const { active } = useSubscription();
  const capture = useCaptureToday();
  const [mode, setMode] = useState<Mode>('skin');

  // Auto scan (Premium): once a scan is due, the first skincare photo you log from then on becomes
  // that week's scan by itself, so there's no separate camera step.
  const autoScan = (() => {
    if (!active) return undefined;
    const isSkin = (e: JournalEntry) => !e.lookId && kindOf(e, customProducts) === 'skincare';
    const last = entries.find((e) => e.scan && !e.lookId);
    const dueOn = last ? addDays(last.date, 7) : undefined;
    return entries.find((e) => isSkin(e) && !!e.photoUri && !e.scan && (!dueOn || e.date >= dueOn) && e.date <= today());
  })();
  useEffect(() => {
    if (autoScan) saveEntry({ ...autoScan, scan: {} });
  }, [autoScan, saveEntry]);
  if (!profile) return null;

  // A day counts as makeup when it's a try-on look or it used any makeup product; everything else is skincare.
  const isMakeup = (e: JournalEntry) => kindOf(e, customProducts) === 'makeup';
  const makeupEntries = entries.filter(isMakeup);
  const skinEntries = entries.filter((e) => !isMakeup(e));
  const shown = mode === 'skin' ? skinEntries : makeupEntries;
  const skinToday = skinEntries.find((e) => e.date === today());
  const name = profile.firstName || me?.display_name || me?.username || '';
  const avatarUri = profile.avatarUri ?? me?.avatar_url ?? undefined;


  return (
    <Screen tab scrolls>
      <JournalScreen
        entries={shown}
        customProducts={customProducts}
        onCapture={capture}
        onOpen={(entry) => router.push({ pathname: '/entry', params: { id: entry.id } })}
        onOpenDay={(date) => router.push({ pathname: '/entry', params: { date } })}
        hideRecord
        hideToday={mode === 'makeup'}
        header={
          <View>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{greeting()}{name ? `, ${name}` : ''}</Text>
              <Text style={styles.hello}>{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
            </View>
            <Pressable onPress={() => router.push('/reminders')} hitSlop={8} style={styles.bell} accessibilityRole="button" accessibilityLabel="Reminders">
              <SymbolView name={{ ios: 'bell', android: 'notifications', web: 'notifications' }} size={19} tintColor={colors.ink} />
            </Pressable>
            <Pressable onPress={() => router.push('/profile')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Your profile">
              <Avatar uri={avatarUri} name={name || profile.email} color={me?.avatar_color} size={40} />
            </Pressable>
          </View>
          <View style={styles.segment}>
            {(['skin', 'makeup'] as Mode[]).map((m) => (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                style={[styles.segBtn, mode === m && styles.segOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === m }}
              >
                <Text style={[styles.segText, mode === m && styles.segTextOn]}>{m === 'skin' ? 'Skincare' : 'Makeup'}</Text>
              </Pressable>
            ))}
          </View>
          </View>
        }
      >
        {mode === 'makeup' ? (
          <MakeupHome entries={makeupEntries} customProducts={customProducts} onCapture={capture} />
        ) : (
        <>
        <RoutineCard />
        <Row
          icon={active ? { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' } : { ios: 'lock.fill', android: 'lock', web: 'lock' }}
          title={`Your plan: ${planFor(profile).title}`}
          sub={active ? '8 weeks, one focus at a time' : 'Premium · an 8-week plan for your skin'}
          onPress={() => router.push('/plan')}
        />
        <Pressable onPress={() => router.push('/progress')} accessibilityRole="button" accessibilityLabel="Your progress">
          <SkinScoreCard entries={entries} />
        </Pressable>
        <View style={{ height: 10 }} />
        <SkinCharts entries={entries} customProducts={customProducts} />
        {/* Rate today's skin, then your best-rated skin days */}
        {skinToday && <RateTodayCard entry={skinToday} question="How’s your skin today?" words={SKIN_WORDS} />}
        <TopDays entries={shown} title="Your best skin days" />
        </>
        )}
      </JournalScreen>
      {/* First time in the app: a short tour of the tabs */}
      <FirstRunTutorial />
    </Screen>
  );
}

/** Makeup side of Home: your looks this month, recent looks and the makeup you reach for most. */
const MAKEUP_WORDS = ['Not your best', 'It was okay', 'Pretty good', 'Loved it', 'Flawless'];
const SKIN_WORDS = ['Rough day', 'A bit off', 'Okay', 'Feeling good', 'Glowing'];

function MakeupHome({ entries, customProducts, onCapture }: { entries: JournalEntry[]; customProducts: Parameters<typeof findProduct>[1]; onCapture: () => void }) {
  const styles = useStyles();
  // Today's makeup: rate how it turned out (instead of a big photo).
  const todayLook = entries.find((e) => e.date === today());
  const month = today().slice(0, 7);
  const thisMonth = new Set(entries.filter((e) => e.date.startsWith(month)).map((e) => e.date)).size;
  const looks = entries.filter((e) => e.photoUri).slice(0, 12);
  const top = Object.entries(productUsage(entries))
    .map(([id, u]) => ({ id, u, p: findProduct(id, customProducts) }))
    .filter((x) => !!x.p && !SKINCARE.includes(x.p.category))
    .sort((a, b) => b.u.count - a.u.count)
    .slice(0, 6);
  return (
    <FadeIn>
      {todayLook && <RateTodayCard entry={todayLook} question="How was today’s makeup?" words={MAKEUP_WORDS} />}
      <View style={styles.mHero}>
        <Text style={styles.mHeroTitle}>Your makeup</Text>
        <Text style={styles.mHeroSub}>{thisMonth} look{thisMonth === 1 ? '' : 's'} logged this month</Text>
        <View style={styles.mHeroBtns}>
          <PressableScale style={[styles.mBtn, styles.mBtnWhite]} onPress={onCapture} accessibilityRole="button">
            <Text style={styles.mBtnTextDark}>Log today’s look</Text>
          </PressableScale>
          <PressableScale style={styles.mBtn} onPress={() => router.push('/tryon')} accessibilityRole="button">
            <Text style={styles.mBtnText}>Try a look</Text>
          </PressableScale>
        </View>
      </View>

      <Text style={styles.mSection}>Recent looks</Text>
      {looks.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }} style={{ marginHorizontal: -20 }} contentInset={{ left: 20, right: 20 }} contentOffset={{ x: -20, y: 0 }}>
          {looks.map((e) => (
            <Pressable key={e.id} onPress={() => router.push({ pathname: '/entry', params: { id: e.id } })} accessibilityRole="button">
              <Image source={{ uri: e.photoUri }} style={styles.mLook} />
              {e.rating ? <StarBadge n={e.rating} /> : null}
              <Text style={styles.mLookDate}>{new Date(`${e.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Text style={styles.mEmpty}>Log a day with makeup products, or save a try-on, and your looks show up here.</Text>
      )}

      <Text style={styles.mSection}>Most used makeup</Text>
      {top.length ? (
        <View style={styles.mGrid}>
          {top.map(({ id, u, p }) => (
            <Pressable key={id} style={styles.mItem} onPress={() => router.push({ pathname: '/product/[id]', params: { id } })} accessibilityRole="button">
              <ProductThumb category={p!.category} id={id} image={p!.imageUrl} size={48} />
              <Text style={styles.mItemName} numberOfLines={2}>{p!.name}</Text>
              <Text style={styles.mItemMeta}>Used {u.count}×</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={styles.mEmpty}>Tick the makeup you used when you log a day to see your favourites.</Text>
      )}
      <TopDays entries={entries} title="Your top looks" />
      <View style={{ height: 16 }} />
    </FadeIn>
  );
}

function Row(
{ icon, title, sub, onPress }: { icon: SymbolViewProps['name']; title: string; sub: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <PressableScale style={styles.row} scaleTo={0.98} onPress={onPress} accessibilityRole="button">
      <View style={styles.rowIcon}>
        <SymbolView name={icon} size={20} tintColor={colors.rose} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.rowSub} numberOfLines={1}>{sub}</Text>
      </View>
      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={13} tintColor={colors.tertiary} />
    </PressableScale>
  );
}

const useStyles = createStyles((colors) => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, marginBottom: 20 },
  hello: { fontSize: 14, color: colors.muted, marginTop: 4 },
  segment: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 999, padding: 3, marginBottom: 18 },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segOn: { backgroundColor: colors.card, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  segText: { fontSize: 14, color: colors.muted },
  segTextOn: { color: colors.ink, fontWeight: '500' },
  mHero: { backgroundColor: colors.rose, borderRadius: radius + 8, borderCurve: 'continuous', padding: 20 },
  mHeroTitle: { color: '#fff', fontSize: 22, fontWeight: '500' },
  mHeroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 14, marginTop: 4 },
  mHeroBtns: { flexDirection: 'row', gap: 10, marginTop: 18 },
  mBtn: { flex: 1, paddingVertical: 12, borderRadius: 999, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  mBtnWhite: { backgroundColor: '#fff', borderColor: '#fff' },
  mBtnText: { color: '#fff', fontSize: 14, fontWeight: '500' },
  mBtnTextDark: { color: colors.ink, fontSize: 14, fontWeight: '500' },
  mSection: { fontSize: 17, color: colors.ink, marginTop: 24, marginBottom: 12 },
  mLook: { width: 110, height: 140, borderRadius: 16, backgroundColor: colors.fill },
  mLookDate: { fontSize: 12, color: colors.muted, marginTop: 6 },
  mEmpty: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  mGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  mItem: { width: '31%', flexGrow: 1, alignItems: 'center', borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 6 },
  mItemName: { fontSize: 13, color: colors.ink, lineHeight: 17, textAlign: 'center' },
  mItemMeta: { fontSize: 11, color: colors.muted },
  title: { fontSize: 28, fontWeight: '400', color: colors.ink, letterSpacing: -0.6 },
  bell: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius + 4,
    borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 10,
  },
  rowIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 15, color: colors.ink },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
}));
