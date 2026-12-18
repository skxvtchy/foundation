import {
  getAvailablePurchases,
  isEligibleForIntroOfferIOS,
  isUserCancelledError,
  useIAP,
  type Purchase,
  type ProductSubscription,
} from 'expo-iap';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { PRIVACY_URL, SUBSCRIPTION_SKUS, TERMS_URL, iapAvailable } from '../iap';
import { useSubscription } from '../SubscriptionContext';
import { colors, scriptFont } from '../theme';

/** What everyone gets vs. what Premium adds. Free covers the habit (logging, ranking, social); Premium is the AI and expiry tracking. */
const FEATURES: { title: string; free: boolean }[] = [
  { title: 'Daily skincare log & history', free: true },
  { title: 'Rate & rank your products', free: true },
  { title: 'Post, follow & comment', free: true },
  { title: 'Shade matches for your skin', free: true },
  { title: 'AI try-on on your own face', free: false },
  { title: 'Step-by-step guides on your face', free: false },
  { title: 'Describe your own custom looks', free: false },
  { title: 'Expiry tracking & reminders', free: false },
];

/** The paywall shown at the end of onboarding. Purchases need StoreKit, so Expo Go and web get a placeholder. */
export function PaywallScreen({ onClose }: { onClose?: () => void }) {
  return (
    <View style={styles.root}>
      {onClose && (
        <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
          <SymbolView name="xmark" size={14} weight="bold" tintColor={colors.ink} fallback={<Text style={styles.closeText}>×</Text>} />
        </Pressable>
      )}
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.logo}>Baddies</Text>
        <Text style={styles.title}>Your plan is ready.{'\n'}Unlock it.</Text>
        <View style={styles.table}>
          <View style={styles.tableHead}>
            <Text style={[styles.tableTitle, { flex: 1 }]} />
            <Text style={styles.colHead}>Free</Text>
            <Text style={[styles.colHead, styles.colPremium]}>Premium</Text>
          </View>
          {FEATURES.map((f, i) => (
            <View key={f.title} style={[styles.tableRow, i > 0 && styles.tableLine]}>
              <Text style={styles.feature}>{f.title}</Text>
              <View style={styles.col}>{f.free ? <Check /> : <Dash />}</View>
              <View style={[styles.col, styles.colPremiumCell]}>
                <Check premium />
              </View>
            </View>
          ))}
        </View>
        {iapAvailable && isSupabaseConfigured ? <Store /> : <NoStore />}
      </ScrollView>
    </View>
  );
}

function Store() {
  const { session } = useAuth();
  const { verifyTransaction } = useSubscription();
  const [selected, setSelected] = useState(SUBSCRIPTION_SKUS[0]);
  const [busy, setBusy] = useState<null | 'buy' | 'restore'>(null);
  const [error, setError] = useState<string | null>(null);

  const { connected, subscriptions, fetchProducts, requestPurchase, finishTransaction, restorePurchases } = useIAP({
    // Confirm with our server (which asks Apple) before finishing, so a dropped connection
    // leaves the transaction unfinished and StoreKit delivers it again next launch.
    onPurchaseSuccess: async (purchase: Purchase) => {
      try {
        const active = await verifyTransaction(purchase.id);
        await finishTransaction({ purchase, isConsumable: false });
        if (!active) setError('That subscription isn’t active. If you were charged, tap Restore purchases.');
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    onPurchaseError: (e) => {
      setBusy(null);
      if (!isUserCancelledError(e)) setError(e.message || 'The purchase didn’t go through. Please try again.');
    },
  });

  useEffect(() => {
    if (connected) fetchProducts({ skus: SUBSCRIPTION_SKUS, type: 'subs' }).catch((e) => setError(String(e)));
  }, [connected, fetchProducts]);

  // Keep the order from SUBSCRIPTION_SKUS (first = highlighted).
  const plans = SUBSCRIPTION_SKUS.map((id) => subscriptions.find((s) => s.id === id)).filter(
    (p): p is ProductSubscription => !!p,
  );
  const plan = plans.find((p) => p.id === selected);

  // Only offer the free trial to people Apple will actually give it to (one trial per subscription group).
  const groupId = plans.map((p) => (isIos(p) ? p.subscriptionGroupIdIOS : null)).find((g) => !!g) ?? null;
  const [eligible, setEligible] = useState<{ group: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!groupId) return;
    let live = true;
    isEligibleForIntroOfferIOS(groupId)
      .then((ok) => live && setEligible({ group: groupId, ok }))
      .catch(() => live && setEligible({ group: groupId, ok: false }));
    return () => {
      live = false;
    };
  }, [groupId]);
  const trialOk = !!eligible && eligible.group === groupId && eligible.ok;
  const trialFor = (p: ProductSubscription) => (trialOk ? freeTrial(p) : null);
  const trial = plan ? trialFor(plan) : null;

  const buy = async () => {
    if (!plan || busy) return;
    setBusy('buy');
    setError(null);
    try {
      await requestPurchase({
        type: 'subs',
        request: {
          // Links the App Store transaction to this account, so renewal notifications find the right user.
          apple: { sku: plan.id, appAccountToken: session?.user.id ?? null, andDangerouslyFinishTransactionAutomatically: false },
        },
      });
      // The result arrives in onPurchaseSuccess / onPurchaseError.
    } catch (e) {
      setBusy(null);
      if (!isUserCancelledError(e)) setError(e instanceof Error ? e.message : String(e));
    }
  };

  const restore = async () => {
    if (busy) return;
    setBusy('restore');
    setError(null);
    try {
      await restorePurchases();
      const purchases = (await getAvailablePurchases())
        .filter((p) => SUBSCRIPTION_SKUS.includes(p.productId))
        .sort((a, b) => (b.transactionDate ?? 0) - (a.transactionDate ?? 0));
      let active = false;
      for (const p of purchases) {
        if (await verifyTransaction(p.id)) {
          active = true;
          break;
        }
      }
      if (!active) Alert.alert('Nothing to restore', 'We couldn’t find an active Baddies subscription on this Apple ID.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <View style={styles.plans}>
        {!connected || plans.length === 0 ? (
          <View style={styles.plansLoading}>
            <ActivityIndicator color={colors.rose} />
            <Text style={styles.fine}>{connected ? 'Loading plans…' : 'Connecting to the App Store…'}</Text>
          </View>
        ) : (
          plans.map((p, i) => {
            const on = p.id === selected;
            const t = trialFor(p);
            return (
              <Pressable
                key={p.id}
                style={[styles.plan, on && styles.planOn]}
                onPress={() => setSelected(p.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                {i === 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>BEST VALUE</Text>
                  </View>
                )}
                <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
                <View style={styles.flex}>
                  <Text style={styles.planName}>{p.displayName || p.title}</Text>
                  <Text style={styles.planSub}>{t ? `${t} free, then ` : ''}{p.displayPrice} / {period(p)}</Text>
                </View>
              </Pressable>
            );
          })
        )}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={({ pressed }) => [styles.cta, (!plan || !!busy) && styles.ctaOff, pressed && styles.pressed]}
        onPress={buy}
        disabled={!plan || !!busy}
        accessibilityRole="button"
      >
        {busy === 'buy' ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.ctaText}>{trial ? `Start my ${trial} free trial` : 'Continue'}</Text>
        )}
      </Pressable>
      {plan && (
        <Text style={styles.ctaSub}>
          {trial ? `${trial} free, then ${plan.displayPrice} / ${period(plan)}. ` : `${plan.displayPrice} / ${period(plan)}. `}
          Cancel anytime.
        </Text>
      )}

      <Legal onRestore={restore} restoring={busy === 'restore'} />
    </>
  );
}

/** Expo Go / web / Android: StoreKit isn't there. */
function Check({ premium }: { premium?: boolean }) {
  const tint = premium ? colors.rose : colors.good;
  return (
    <SymbolView
      name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
      size={20}
      tintColor={tint}
      fallback={<Text style={{ color: tint, fontWeight: '800' }}>✓</Text>}
      accessibilityLabel="Included"
    />
  );
}

function Dash() {
  return <Text style={styles.dash} accessibilityLabel="Not included">—</Text>;
}

function NoStore() {
  const { skipForDev } = useSubscription();
  return (
    <View style={styles.noStore}>
      <Text style={styles.noStoreTitle}>
        {isSupabaseConfigured ? 'Subscriptions need the iPhone app' : 'Subscriptions aren’t set up yet'}
      </Text>
      <Text style={styles.fine}>
        {isSupabaseConfigured
          ? 'In-app purchases only work in an iOS development or App Store build, not in Expo Go or on the web.'
          : 'Add your Supabase keys to .env.local so purchases can be confirmed. See docs/SETUP.md.'}
      </Text>
      {skipForDev && (
        <Pressable style={[styles.cta, { marginTop: 16 }]} onPress={skipForDev}>
          <Text style={styles.ctaText}>Skip (development only)</Text>
        </Pressable>
      )}
    </View>
  );
}

function Legal({ onRestore, restoring }: { onRestore: () => void; restoring: boolean }) {
  return (
    <>
      <View style={styles.links}>
        <Pressable hitSlop={8} onPress={onRestore} disabled={restoring}>
          <Text style={styles.link}>{restoring ? 'Restoring…' : 'Restore purchases'}</Text>
        </Pressable>
        <Text style={styles.dot}>·</Text>
        <Pressable hitSlop={8} onPress={() => Linking.openURL(TERMS_URL)}>
          <Text style={styles.link}>Terms of Use</Text>
        </Pressable>
        {PRIVACY_URL ? (
          <>
            <Text style={styles.dot}>·</Text>
            <Pressable hitSlop={8} onPress={() => Linking.openURL(PRIVACY_URL)}>
              <Text style={styles.link}>Privacy Policy</Text>
            </Pressable>
          </>
        ) : null}
      </View>
      <Text style={styles.legal}>
        Payment is charged to your Apple ID when you confirm (or when the free trial ends). The subscription renews
        automatically at the same price unless you cancel at least 24 hours before the end of the current period. Manage
        or cancel anytime in Settings → Apple ID → Subscriptions.
      </Text>
    </>
  );
}

function isIos(p: ProductSubscription): p is Extract<ProductSubscription, { subscriptionPeriodUnitIOS?: unknown }> {
  return 'subscriptionPeriodUnitIOS' in p;
}

function period(p: ProductSubscription): string {
  if (!isIos(p)) return 'period';
  const n = Number(p.subscriptionPeriodNumberIOS ?? 1);
  const unit = p.subscriptionPeriodUnitIOS ?? 'month';
  return n > 1 ? `${n} ${unit}s` : unit;
}

/** "3-day", "1-week"… if the plan starts with a free trial. */
function freeTrial(p: ProductSubscription): string | null {
  if (!isIos(p) || p.introductoryPricePaymentModeIOS !== 'free-trial') return null;
  const n = Number(p.introductoryPriceNumberOfPeriodsIOS ?? 1);
  const unit = p.introductoryPriceSubscriptionPeriodIOS ?? 'day';
  return `${n}-${unit}`;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  close: {
    position: 'absolute', top: 12, right: 20, zIndex: 2, width: 34, height: 34, borderRadius: 17,
    backgroundColor: '#F3EDEF', alignItems: 'center', justifyContent: 'center',
  },
  closeText: { fontSize: 20, color: colors.ink, fontWeight: '600' },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingTop: 44, paddingBottom: 48 },
  logo: { fontFamily: scriptFont, fontSize: 34, lineHeight: 54, color: colors.rose, textAlign: 'center' },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '800', color: colors.ink, textAlign: 'center', letterSpacing: -0.8 },
  table: { marginTop: 28, backgroundColor: colors.card, borderRadius: 20, paddingVertical: 6, overflow: 'hidden' },
  tableHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  tableTitle: { fontSize: 13 },
  colHead: { width: 64, textAlign: 'center', fontSize: 13, fontWeight: '800', color: colors.muted },
  colPremium: { color: colors.rose },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 46 },
  tableLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  feature: { flex: 1, fontSize: 14, color: colors.ink, fontWeight: '600', paddingVertical: 10, paddingRight: 8 },
  col: { width: 64, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  colPremiumCell: { backgroundColor: '#FFF5F8' },
  dash: { color: colors.tertiary, fontSize: 16, fontWeight: '700' },

  plans: { marginTop: 32, gap: 14 },
  plansLoading: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  plan: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: 18,
    borderWidth: 2, borderColor: colors.line, paddingHorizontal: 18, paddingVertical: 18,
  },
  planOn: { borderColor: colors.rose, backgroundColor: '#FFF5F8' },
  badge: {
    position: 'absolute', top: -11, right: 16, backgroundColor: colors.rose, borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  radio: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#D8CDD1', alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.rose },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.rose },
  planName: { fontSize: 17, fontWeight: '700', color: colors.ink },
  planSub: { fontSize: 14, color: colors.muted, marginTop: 2 },

  error: {
    color: colors.bad, backgroundColor: colors.badSoft, borderRadius: 12, padding: 12, marginTop: 14, fontSize: 14,
    lineHeight: 20, overflow: 'hidden',
  },
  cta: {
    backgroundColor: colors.rose, borderRadius: 999, height: 58, alignItems: 'center', justifyContent: 'center',
    marginTop: 20, shadowColor: colors.rose, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 6 },
  },
  ctaOff: { opacity: 0.5, shadowOpacity: 0 },
  ctaText: { color: '#fff', fontWeight: '800', fontSize: 17 },
  // Apple requires the billed amount to be clear and prominent, not fine print.
  ctaSub: { textAlign: 'center', color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: 12 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },

  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 22, flexWrap: 'wrap' },
  link: { color: colors.ink, fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },
  dot: { color: colors.tertiary },
  legal: { color: colors.tertiary, fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 14 },
  fine: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },

  noStore: { marginTop: 32, backgroundColor: colors.roseSoft, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 22, gap: 8 },
  noStoreTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, textAlign: 'center' },
});
