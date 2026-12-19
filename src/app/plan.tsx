import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { PressableScale } from '../components/Motion';
import { ProductThumb } from '../components/ProductThumb';
import { addDays, today } from '../dates';
import { findProduct } from '../data/products';
import { Screen } from '../components/Screen';
import { PLAN_WEEKS, planFor, usePlanWeek } from '../plan';
import { useSubscription } from '../SubscriptionContext';
import { createStyles, radius, useTheme } from '../theme';

/** Your 8-week plan, built from your main skin concern. Premium. */
export default function PlanRoute() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { profile } = useApp();
  const { active } = useSubscription();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!profile) return null;
  const plan = planFor(profile);

  return (
    <Screen>
      <View style={styles.bar}>
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
          <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={18} tintColor={colors.ink} />
        </Pressable>
        <Text style={styles.barTitle}>Your plan</Text>
        <View style={{ width: 18 }} />
      </View>
      {active ? <PlanBody /> : <Locked title={plan.title} />}
    </Screen>
  );
}

/** Only mounted for premium, so the plan's start date is set the first time a subscriber opens it. */
function PlanBody() {
  const styles = useStyles();
  const { profile, opened, entries, customProducts } = useApp();
  // What you're using now: marked as opened, or logged in the last two weeks.
  const since = addDays(today(), -13);
  const using = [...new Set([...Object.keys(opened), ...entries.filter((e) => e.date >= since).flatMap((e) => e.productIds)])]
    .map((id) => ({ id, p: findProduct(id, customProducts) }))
    .filter((x) => !!x.p);
  const { week } = usePlanWeek();
  const plan = planFor(profile!);

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <View style={styles.hero}>
        <Text style={styles.heroMeta}>Week {week} of {PLAN_WEEKS}</Text>
        <Text style={styles.heroTitle}>{plan.title}</Text>
        <View style={styles.segs}>
          {Array.from({ length: PLAN_WEEKS }, (_, i) => (
            <View key={i} style={[styles.seg, i < week && styles.segOn]} />
          ))}
        </View>
        <Text style={styles.heroGoal}>Goal: {plan.goal}</Text>
      </View>

      {/* The products this plan runs on: what you're using now */}
      <View style={styles.usingHead}>
        <Text style={styles.usingTitle}>Products you’re using</Text>
        <Pressable onPress={() => router.push({ pathname: '/products', params: { view: 'yours' } })} hitSlop={8} accessibilityRole="button">
          <Text style={styles.usingLink}>{using.length ? 'Edit' : 'Add'}</Text>
        </Pressable>
      </View>
      {using.length === 0 ? (
        <Text style={styles.usingEmpty}>Add the products you use and your plan works them in.</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.usingScroll} contentContainerStyle={styles.usingRow}>
          {using.map(({ id, p }) => (
            <Pressable key={id} style={styles.usingCard} onPress={() => router.push({ pathname: '/product/[id]', params: { id } })} accessibilityRole="button">
              <ProductThumb category={p!.category} size={52} />
              <Text style={styles.usingBrand} numberOfLines={1}>{p!.brand}</Text>
              <Text style={styles.usingName} numberOfLines={2}>{p!.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {plan.weeks.map((w, i) => {
        const n = i + 1;
        const now = n === week;
        const past = n < week;
        return (
          <View key={i} style={[styles.week, now && styles.weekNow]}>
            <View style={[styles.num, past && styles.numPast, now && styles.numNow]}>
              {past ? (
                <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={12} weight="bold" tintColor="#fff" />
              ) : (
                <Text style={[styles.numText, now && { color: '#fff' }]}>{n}</Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.weekLabel}>{now ? 'This week' : `Week ${n}`}</Text>
              <Text style={styles.weekFocus}>{w.focus}</Text>
              {(now || n === week + 1) &&
                w.tasks.map((t) => (
                  <View key={t} style={styles.task}>
                    <View style={styles.bullet} />
                    <Text style={styles.taskText}>{t}</Text>
                  </View>
                ))}
            </View>
          </View>
        );
      })}

      <PressableScale style={styles.primary} onPress={() => router.push('/routine')} accessibilityRole="button">
        <Text style={styles.primaryText}>Today’s routine</Text>
      </PressableScale>
    </ScrollView>
  );
}

function Locked({ title }: { title: string }) {
  const { setDevPremium } = useSubscription();
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.body}>
      <View style={styles.hero}>
        <Text style={styles.heroMeta}>8-week plan</Text>
        <Text style={styles.heroTitle}>{title}</Text>
        <View style={styles.segs}>
          {Array.from({ length: PLAN_WEEKS }, (_, i) => (
            <View key={i} style={styles.seg} />
          ))}
        </View>
      </View>
      <Text style={styles.lockTitle}>A plan made for your skin</Text>
      {[
        'A focus for each week, built from your skin type and concerns',
        'Simple tasks that fit into your routine',
        'Weekly face scans to see it working, side by side',
      ].map((t) => (
        <View key={t} style={styles.perk}>
          <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={18} tintColor={colors.rose} />
          <Text style={styles.perkText}>{t}</Text>
        </View>
      ))}
      <PressableScale style={styles.primary} onPress={() => router.push('/paywall')} accessibilityRole="button">
        <SymbolView name={{ ios: 'lock.open.fill', android: 'lock_open', web: 'lock_open' }} size={15} tintColor="#fff" />
        <Text style={styles.primaryText}>Unlock with Premium</Text>
      </PressableScale>
      {setDevPremium && (
        <Pressable onPress={() => setDevPremium(true)} style={styles.devLink} accessibilityRole="button">
          <Text style={styles.devText}>Preview as Premium (development only)</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const useStyles = createStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  barTitle: { fontSize: 16, fontWeight: '500', color: colors.ink },
  body: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 10 },
  hero: { backgroundColor: colors.rose, borderRadius: radius + 4, borderCurve: 'continuous', padding: 18, marginBottom: 8 },
  heroMeta: { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '400', marginTop: 4 },
  segs: { flexDirection: 'row', gap: 5, marginTop: 14 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' },
  segOn: { backgroundColor: '#fff' },
  heroGoal: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 12 },
  usingHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6 },
  usingTitle: { fontSize: 17, fontWeight: '500', color: colors.ink },
  usingLink: { fontSize: 14, fontWeight: '600', color: colors.rose },
  usingEmpty: { fontSize: 14, color: colors.muted, marginBottom: 8 },
  usingScroll: { marginHorizontal: -20, marginBottom: 8 },
  usingRow: { gap: 8, paddingHorizontal: 20 },
  usingCard: {
    width: 112, padding: 10, alignItems: 'center', borderRadius: radius, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.card,
  },
  usingBrand: { fontSize: 11, color: colors.muted, marginTop: 8, textAlign: 'center' },
  usingName: { fontSize: 13, color: colors.ink, marginTop: 1, lineHeight: 17, textAlign: 'center' },
  week: {
    flexDirection: 'row', gap: 14, backgroundColor: colors.card, borderRadius: radius, borderCurve: 'continuous',
    borderWidth: 1, borderColor: colors.line, padding: 14,
  },
  weekNow: { borderColor: colors.rose, backgroundColor: colors.roseTint },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  numPast: { backgroundColor: colors.good },
  numNow: { backgroundColor: colors.rose },
  numText: { fontSize: 13, color: colors.muted },
  weekLabel: { fontSize: 12, color: colors.muted },
  weekFocus: { fontSize: 16, color: colors.ink, marginTop: 1 },
  task: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  bullet: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.rose },
  taskText: { flex: 1, fontSize: 14, color: colors.ink },
  lockTitle: { fontSize: 22, fontWeight: '400', color: colors.ink, marginTop: 8, marginBottom: 4 },
  perk: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  perkText: { flex: 1, fontSize: 15, color: colors.ink, lineHeight: 21 },
  primary: {
    flexDirection: 'row', gap: 8, backgroundColor: colors.inverse, borderRadius: 999, paddingVertical: 17,
    alignItems: 'center', justifyContent: 'center', marginTop: 16,
  },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '500' },
  devLink: { alignSelf: 'center', padding: 10, marginTop: 4 },
  devText: { fontSize: 13, color: colors.muted, textDecorationLine: 'underline' },
}));
