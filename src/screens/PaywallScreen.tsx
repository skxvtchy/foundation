import {
  getAvailablePurchases,
  isEligibleForIntroOfferIOS,
  isUserCancelledError,
  useIAP,
  type Purchase,
  type ProductSubscription,
} from 'expo-iap';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../AuthContext';
import { FadeIn, PressableScale, Pulse, Shimmer } from '../components/Motion';
import { isSupabaseConfigured } from '../lib/supabase';
import { ALL_SKUS, GIFT_SKU, SUBSCRIPTION_SKUS, iapAvailable } from '../iap';
import { openLegal } from '../legal';
import { useSubscription } from '../SubscriptionContext';
import { scriptFont, createStyles, useTheme } from '../theme';

type Icon = SymbolViewProps['name'];
const native = Platform.OS !== 'web';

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

const ICONS = {
  crown: { ios: 'crown.fill', android: 'workspace_premium', web: 'workspace_premium' },
  gift: { ios: 'gift.fill', android: 'redeem', web: 'redeem' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
} satisfies Record<string, Icon>;

/** The paywall shown at the end of onboarding. Purchases need StoreKit, so Expo Go and web get a placeholder. */
export function PaywallScreen({ onClose }: { onClose?: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const store = iapAvailable && isSupabaseConfigured;
  // Closing (or cancelling Apple's payment sheet) shows the gift offer once, if the App Store has it.
  const [giftReady, setGiftReady] = useState(false);
  const [giftSeen, setGiftSeen] = useState(false);
  const [showGift, setShowGift] = useState(false);
  const offerGift = () => {
    if (!giftReady || giftSeen) return false;
    setGiftSeen(true);
    setShowGift(true);
    return true;
  };
  const close = onClose && (() => (showGift || !offerGift() ? onClose() : undefined));

  return (
    <View style={styles.root}>
      {close && (
        <Pressable onPress={close} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
          <SymbolView name={ICONS.close} size={14} weight="bold" tintColor={colors.ink} fallback={<Text style={styles.closeText}>×</Text>} />
        </Pressable>
      )}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {store ? (
          <Store
            showGift={showGift}
            onGiftReady={setGiftReady}
            onPurchaseCancelled={offerGift}
            onDeclineGift={() => (onClose ? onClose() : setShowGift(false))}
          />
        ) : (
          <>
            <Hero icon={ICONS.crown} />
            <Header title={'Unlock Baddies\nPremium'} sub="Try every look on your own face before you buy a thing." />
            <SocialProof delay={240} />
            <Highlights />
            <Compare />
            <NoStore />
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** A big rose icon tile in a softly pulsing glow. */
function Hero({ icon }: { icon: Icon }) {
  const styles = useStyles();
  return (
    <FadeIn style={styles.hero} distance={8}>
      <Pulse style={styles.heroGlowOuter} min={0.86}>
        {null}
      </Pulse>
      <Pulse style={styles.heroGlowInner} min={0.94}>
        {null}
      </Pulse>
      <View style={styles.heroTile}>
        <SymbolView name={icon} size={40} tintColor="#fff" fallback={<Text style={styles.heroFallback}>B</Text>} />
      </View>
    </FadeIn>
  );
}

function Header({ title, sub }: { title: string; sub?: string }) {
  const styles = useStyles();
  return (
    <FadeIn delay={80}>
      <Text style={styles.logo}>Baddies</Text>
      <Text style={styles.title}>{title}</Text>
      {sub && <Text style={styles.sub}>{sub}</Text>}
    </FadeIn>
  );
}

/** The headline when a free trial is on offer: "3 days FREE", then the price it renews at. */
function TrialHeader({ trial, price, per }: { trial: string; price: string; per: string }) {
  const styles = useStyles();
  const [n, ...unit] = trialLabel(trial).split(' ');
  return (
    <FadeIn delay={80}>
      <Text style={styles.eyebrow}>Try Baddies Premium</Text>
      <Text style={styles.trialBig} accessibilityRole="header">
        <Text style={styles.trialNum}>{n}</Text> {unit.join(' ')} <Text style={styles.trialFree}>FREE</Text>
      </Text>
      <Text style={styles.trialThen}>
        Then {price}/{per}. Cancel anytime.
      </Text>
    </FadeIn>
  );
}

function SocialProof({ delay = 0 }: { delay?: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <FadeIn delay={delay} style={styles.proof}>
      <SymbolView name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={14} tintColor={colors.rose} fallback={null} />
      <Text style={styles.proofText}>Made for beauty lovers</Text>
    </FadeIn>
  );
}

const HIGHLIGHTS: { icon: Icon; title: string; body: string }[] = [
  {
    icon: { ios: 'wand.and.stars', android: 'auto_fix_high', web: 'auto_fix_high' },
    title: 'Try any look on your face',
    body: 'AI try-on with your own selfie, before you buy a thing.',
  },
  {
    icon: { ios: 'list.number', android: 'format_list_numbered', web: 'format_list_numbered' },
    title: 'Step-by-step, on you',
    body: 'Every step of a look shown on your own face.',
  },
  {
    icon: { ios: 'bell.badge.fill', android: 'notifications_active', web: 'notifications_active' },
    title: 'Never use old makeup',
    body: 'Expiry tracking and reminders for your whole kit.',
  },
];

function Highlights() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.highlights}>
      {HIGHLIGHTS.map((h, i) => (
        <FadeIn key={h.title} delay={300 + i * 110} style={styles.highlight}>
          <View style={styles.highlightIcon}>
            <SymbolView name={h.icon} size={20} tintColor={colors.rose} fallback={<View style={styles.iconDot} />} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.highlightTitle}>{h.title}</Text>
            <Text style={styles.highlightBody}>{h.body}</Text>
          </View>
        </FadeIn>
      ))}
    </View>
  );
}

function Compare() {
  const styles = useStyles();
  return (
    <FadeIn delay={500} style={styles.table}>
      <View style={styles.tableHead}>
        <Text style={[styles.tableTitle, { flex: 1 }]}>Free vs Premium</Text>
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
    </FadeIn>
  );
}

/** How the free trial works, day by day, so nobody is surprised by the charge. */
function Timeline({ days, price }: { days: number; price: string }) {
  const styles = useStyles();
  const rows: { icon: Icon; when: string; what: string }[] = [
    {
      icon: { ios: 'lock.open.fill', android: 'lock_open', web: 'lock_open' },
      when: 'Today',
      what: 'Unlock AI try-on, step-by-step guides and expiry reminders.',
    },
    ...(days > 1
      ? [
          {
            icon: { ios: 'bell.fill', android: 'notifications', web: 'notifications' } as Icon,
            when: `Day ${days - 1}`,
            what: 'Last full day to cancel for free, in Settings.',
          },
        ]
      : []),
    { icon: ICONS.crown, when: `Day ${days}`, what: `You’re charged ${price}, unless you cancel before.` },
  ];
  return (
    <View style={styles.timeline}>
      {rows.map((r, i) => (
        <FadeIn key={r.when} delay={260 + i * 140} style={styles.tlRow}>
          <View style={styles.tlRail}>
            <View style={styles.tlDotWrap}>
              {i === 0 && (
                <Pulse style={styles.tlHalo} min={0.7}>
                  {null}
                </Pulse>
              )}
              <View style={[styles.tlDot, i === 0 && styles.tlDotNow]}>
                <SymbolView name={r.icon} size={14} tintColor="#fff" fallback={null} />
              </View>
            </View>
            {i < rows.length - 1 && <View style={styles.tlLine} />}
          </View>
          <View style={[styles.tlText, i === rows.length - 1 && styles.tlTextLast]}>
            <Text style={styles.tlWhen}>{r.when}</Text>
            <Text style={styles.tlWhat}>{r.what}</Text>
          </View>
        </FadeIn>
      ))}
    </View>
  );
}

/** The primary button: springs when pressed, with a soft light sweeping across it. */
function Cta({ label, onPress, disabled, busy }: { label: string; onPress?: () => void; disabled?: boolean; busy?: boolean }) {
  const styles = useStyles();
  return (
    <PressableScale
      style={[styles.cta, disabled && styles.ctaOff]}
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.ctaClip} pointerEvents="none">
        {!disabled && <Shimmer width={420} color="rgba(255,255,255,0.22)" />}
      </View>
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>{label}</Text>}
    </PressableScale>
  );
}

type PlanCardProps = {
  on: boolean;
  onPress: () => void;
  badge: string | null;
  name: string;
  price: string;
  per: string;
  monthly: string | null;
  save: number;
  trial: string | null;
};

/** One plan in the picker: the selected one springs up a little and turns rose. */
function PlanCard({ on, onPress, badge, name, price, per, monthly, save, trial }: PlanCardProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [sel] = useState(() => new Animated.Value(on ? 1 : 0));
  const [press] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.spring(sel, { toValue: on ? 1 : 0, speed: 16, bounciness: 10, useNativeDriver: native }).start();
  }, [on, sel]);
  const springPress = (v: number) => Animated.spring(press, { toValue: v, speed: 40, bounciness: 6, useNativeDriver: native }).start();
  const scale = Animated.multiply(sel.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1.02] }), press);
  return (
    <Pressable
      style={styles.flex}
      onPress={onPress}
      onPressIn={() => springPress(0.96)}
      onPressOut={() => springPress(1)}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
    >
      <Animated.View style={[styles.plan, on && styles.planOn, { transform: [{ scale }] }]}>
        {badge && (
          <View style={[styles.badge, !on && styles.badgeOff]}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        )}
        <Text style={[styles.planName, on && styles.planNameOn]}>{name}</Text>
        <Text style={styles.planPrice}>{price}</Text>
        <Text style={styles.planSub}>per {per}</Text>
        {monthly && <Text style={styles.planMonthly}>{monthly}/mo</Text>}
        {save > 0 && (
          <View style={styles.save}>
            <Text style={styles.saveText}>Save {save}%</Text>
          </View>
        )}
        {trial && (
          <View style={styles.planTrial}>
            <SymbolView name={ICONS.check} size={11} weight="bold" tintColor={colors.good} fallback={null} />
            <Text style={styles.planTrialText}>{trialLabel(trial)} free</Text>
          </View>
        )}
        <View style={styles.flex} />
        <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
      </Animated.View>
    </Pressable>
  );
}

type StoreProps = {
  showGift: boolean;
  onGiftReady: (ready: boolean) => void;
  /** Apple's payment sheet was cancelled; returns true if the gift offer is now showing. */
  onPurchaseCancelled: () => boolean;
  onDeclineGift: () => void;
};

function Store({ showGift, onGiftReady, onPurchaseCancelled, onDeclineGift }: StoreProps) {
  const { colors } = useTheme();
  const styles = useStyles();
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
      if (isUserCancelledError(e)) onPurchaseCancelled();
      else setError(e.message || 'The purchase didn’t go through. Please try again.');
    },
  });

  useEffect(() => {
    if (connected) fetchProducts({ skus: ALL_SKUS, type: 'subs' }).catch((e) => setError(String(e)));
  }, [connected, fetchProducts]);

  // Keep the order from SUBSCRIPTION_SKUS (first = highlighted).
  const plans = SUBSCRIPTION_SKUS.map((id) => subscriptions.find((s) => s.id === id)).filter(
    (p): p is ProductSubscription => !!p,
  );
  const plan = plans.find((p) => p.id === selected);

  // The gift: only when the App Store has the product and it really is cheaper than the regular yearly plan.
  const yearly = plans.find((p) => p.id === SUBSCRIPTION_SKUS[0]);
  const gift = subscriptions.find((s) => s.id === GIFT_SKU);
  const giftOff = yearly?.price && gift?.price ? Math.round((1 - gift.price / yearly.price) * 100) : 0;
  const giftReady = !!gift && giftOff > 0;
  useEffect(() => onGiftReady(giftReady), [giftReady, onGiftReady]);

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

  const buy = async (p: ProductSubscription | undefined) => {
    if (!p || busy) return;
    setBusy('buy');
    setError(null);
    try {
      await requestPurchase({
        type: 'subs',
        request: {
          // Links the App Store transaction to this account, so renewal notifications find the right user.
          apple: { sku: p.id, appAccountToken: session?.user.id ?? null, andDangerouslyFinishTransactionAutomatically: false },
        },
      });
      // The result arrives in onPurchaseSuccess / onPurchaseError.
    } catch (e) {
      setBusy(null);
      if (isUserCancelledError(e)) onPurchaseCancelled();
      else setError(e instanceof Error ? e.message : String(e));
    }
  };

  const restore = async () => {
    if (busy) return;
    setBusy('restore');
    setError(null);
    try {
      await restorePurchases();
      const purchases = (await getAvailablePurchases())
        .filter((p) => ALL_SKUS.includes(p.productId))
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

  if (showGift && gift && yearly) {
    const giftTrial = trialFor(gift);
    return (
      <View style={styles.gift}>
        <Hero icon={ICONS.gift} />
        <FadeIn delay={80}>
          <Text style={styles.title}>We have a gift{'\n'}for you</Text>
          <Text style={styles.sub}>Here’s {giftOff}% off Baddies Premium, just for you. This offer won’t show again.</Text>
        </FadeIn>
        <FadeIn delay={200} style={styles.giftCard}>
          <View style={styles.giftBadge}>
            <Text style={styles.giftBadgeText}>{giftOff}% OFF</Text>
          </View>
          <Text style={styles.giftPlan}>Yearly</Text>
          <View style={styles.giftPrices}>
            <Text style={styles.giftOld}>{yearly.displayPrice}</Text>
            <Text style={styles.giftNew}>{gift.displayPrice}</Text>
            <Text style={styles.giftPer}>/ {period(gift)}</Text>
          </View>
          {perMonth(gift) && <Text style={styles.planSub}>Only {perMonth(gift)} a month</Text>}
        </FadeIn>
        {error && <Text style={styles.error}>{error}</Text>}
        <FadeIn delay={320}>
          <Cta label={`Claim my ${giftOff}% off`} onPress={() => buy(gift)} disabled={!!busy} busy={busy === 'buy'} />
          <Text style={styles.ctaSub}>
            {giftTrial
              ? `${trialLabel(giftTrial)} free, then ${gift.displayPrice} / ${period(gift)}. `
              : `${gift.displayPrice} / ${period(gift)}. `}
            Cancel anytime.
          </Text>
        </FadeIn>
        <Pressable hitSlop={8} onPress={onDeclineGift} style={styles.noThanks} accessibilityRole="button">
          <Text style={styles.noThanksText}>No thanks</Text>
        </Pressable>
        <Legal onRestore={restore} restoring={busy === 'restore'} />
      </View>
    );
  }

  const days = trialDays(trial);
  return (
    <>
      <Hero icon={ICONS.crown} />
      {trial && plan ? (
        <TrialHeader trial={trial} price={plan.displayPrice} per={period(plan)} />
      ) : (
        <Header title={'Unlock Baddies\nPremium'} />
      )}
      <SocialProof delay={200} />
      {trial && plan && days ? <Timeline days={days} price={plan.displayPrice} /> : <Highlights />}

      <FadeIn delay={420} style={styles.plans}>
        {!connected || plans.length === 0 ? (
          <View style={styles.plansLoading}>
            <ActivityIndicator color={colors.rose} />
            <Text style={styles.fine}>{connected ? 'Loading plans…' : 'Connecting to the App Store…'}</Text>
          </View>
        ) : (
          plans.map((p, i) => {
            const t = trialFor(p);
            const monthly = isIos(p) && p.subscriptionPeriodUnitIOS !== 'month' ? perMonth(p) : null;
            return (
              <PlanCard
                key={p.id}
                on={p.id === selected}
                onPress={() => setSelected(p.id)}
                badge={i === 0 ? 'BEST VALUE' : t ? `${trialLabel(t).toUpperCase()} FREE` : null}
                name={p.displayName || p.title}
                price={p.displayPrice}
                per={period(p)}
                monthly={monthly}
                save={savings(p, plans)}
                trial={t}
              />
            );
          })
        )}
      </FadeIn>

      {trial && (
        <View style={styles.noPay}>
          <SymbolView name={ICONS.check} size={14} weight="bold" tintColor={colors.good} fallback={<Text style={styles.noPayCheck}>✓</Text>} />
          <Text style={styles.noPayText}>No payment due now</Text>
        </View>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      <Cta
        label={trial ? 'Start my free trial' : 'Continue'}
        onPress={() => buy(plan)}
        disabled={!plan || !!busy}
        busy={busy === 'buy'}
      />
      {plan && (
        <Text style={styles.ctaSub}>
          {trial
            ? `${trialLabel(trial)} free, then ${plan.displayPrice} / ${period(plan)}. `
            : `${plan.displayPrice} / ${period(plan)}. `}
          Cancel anytime.
        </Text>
      )}

      <Compare />
      <Legal onRestore={restore} restoring={busy === 'restore'} />
    </>
  );
}

function Check({ premium }: { premium?: boolean }) {
  const { colors } = useTheme();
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
  const styles = useStyles();
  return <Text style={styles.dash} accessibilityLabel="Not included">—</Text>;
}

/** Expo Go / web / Android: StoreKit isn't there. */
function NoStore() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { skipForDev } = useSubscription();
  return (
    <FadeIn delay={620} style={styles.noStore}>
      <View style={styles.noStoreIcon}>
        <SymbolView
          name={{ ios: 'iphone', android: 'smartphone', web: 'smartphone' }}
          size={20}
          tintColor={colors.rose}
          fallback={<View style={styles.iconDot} />}
        />
      </View>
      <Text style={styles.noStoreTitle}>
        {isSupabaseConfigured ? 'Subscriptions need the iPhone app' : 'Subscriptions aren’t set up yet'}
      </Text>
      <Text style={styles.fine}>
        {isSupabaseConfigured
          ? 'In-app purchases only work in an iOS development or App Store build, not in Expo Go or on the web.'
          : 'Add your Supabase keys to .env.local so purchases can be confirmed. See docs/SETUP.md.'}
      </Text>
      {skipForDev && (
        <View style={styles.noStoreCta}>
          <Cta label="Skip (development only)" onPress={skipForDev} />
        </View>
      )}
    </FadeIn>
  );
}

function Legal({ onRestore, restoring }: { onRestore: () => void; restoring: boolean }) {
  const styles = useStyles();
  return (
    <>
      <View style={styles.links}>
        <Pressable hitSlop={8} onPress={onRestore} disabled={restoring}>
          <Text style={styles.link}>{restoring ? 'Restoring…' : 'Restore purchases'}</Text>
        </Pressable>
        <Text style={styles.dot}>·</Text>
        <Pressable hitSlop={8} onPress={() => openLegal('terms')}>
          <Text style={styles.link}>Terms of Use</Text>
        </Pressable>
        <Text style={styles.dot}>·</Text>
        <Pressable hitSlop={8} onPress={() => openLegal('privacy')}>
          <Text style={styles.link}>Privacy Policy</Text>
        </Pressable>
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

/** Trial length in days ("3-day" → 3, "1-week" → 7), for the timeline. */
function trialDays(trial: string | null): number | null {
  const m = trial?.match(/^(\d+)-(day|week|month)/);
  if (!m) return null;
  return Number(m[1]) * ({ day: 1, week: 7, month: 30 } as const)[m[2] as 'day' | 'week' | 'month'];
}

/** "3-day" → "3 days", "1-week" → "1 week". */
function trialLabel(trial: string): string {
  const m = trial.match(/^(\d+)-(\w+)/);
  if (!m) return trial;
  return Number(m[1]) === 1 ? `1 ${m[2]}` : `${m[1]} ${m[2]}s`;
}

/** How many months one billing period of the plan covers, or null if unknown. */
function monthsOf(p: ProductSubscription): number | null {
  if (!isIos(p)) return null;
  const n = Number(p.subscriptionPeriodNumberIOS ?? 1);
  const months = ({ year: 12, month: 1, week: 12 / 52, day: 12 / 365 } as Record<string, number>)[p.subscriptionPeriodUnitIOS ?? 'month'] ?? 1;
  return n * months;
}

/** The plan's price spread over months, in its own currency ("$2.49"), or null if unknown. */
function perMonth(p: ProductSubscription): string | null {
  const months = monthsOf(p);
  if (!months || !p.price || !p.currency) return null;
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: p.currency }).format(p.price / months);
  } catch {
    return null;
  }
}

/** Whole-percent saving of a longer plan over paying the monthly plan for the same time (0 if none or unknown). */
function savings(p: ProductSubscription, plans: ProductSubscription[]): number {
  const months = monthsOf(p);
  if (!months || months <= 1 || !p.price) return 0;
  const monthly = plans.find((o) => monthsOf(o) === 1 && o.price && o.currency === p.currency);
  if (!monthly?.price) return 0;
  const pct = Math.round((1 - p.price / (monthly.price * months)) * 100);
  return pct > 0 ? pct : 0;
}

/** "3-day", "1-week"… if the plan starts with a free trial. */
function freeTrial(p: ProductSubscription): string | null {
  if (!isIos(p) || p.introductoryPricePaymentModeIOS !== 'free-trial') return null;
  const n = Number(p.introductoryPriceNumberOfPeriodsIOS ?? 1);
  const unit = p.introductoryPriceSubscriptionPeriodIOS ?? 'day';
  return `${n}-${unit}`;
}

const useStyles = createStyles((colors) => ({
  root: { flex: 1 },
  close: {
    position: 'absolute', top: 12, right: 24, zIndex: 2, width: 34, height: 34, borderRadius: 17,
    backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center',
  },
  closeText: { fontSize: 20, color: colors.ink, fontWeight: '600' },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingTop: 40, paddingBottom: 48 },

  hero: { alignSelf: 'center', width: 148, height: 148, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  heroGlowOuter: { position: 'absolute', width: 148, height: 148, borderRadius: 74, backgroundColor: `${colors.rose}1F` },
  heroGlowInner: { position: 'absolute', width: 112, height: 112, borderRadius: 56, backgroundColor: colors.roseSoft },
  heroTile: {
    width: 80, height: 80, borderRadius: 26, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.rose, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8,
    transform: [{ rotate: '-6deg' }],
  },
  heroFallback: { fontFamily: scriptFont, fontSize: 34, lineHeight: 52, color: '#fff' },

  logo: { fontFamily: scriptFont, fontSize: 28, lineHeight: 46, color: colors.rose, textAlign: 'center' },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '800', color: colors.ink, textAlign: 'center', letterSpacing: -0.8 },
  sub: { fontSize: 16, color: colors.muted, textAlign: 'center', lineHeight: 22, marginTop: 10, paddingHorizontal: 8 },

  eyebrow: {
    fontSize: 13, fontWeight: '800', color: colors.rose, textAlign: 'center', letterSpacing: 1.2, textTransform: 'uppercase',
    marginTop: 4,
  },
  trialBig: { fontSize: 44, lineHeight: 52, fontWeight: '900', color: colors.ink, textAlign: 'center', letterSpacing: -1.2, marginTop: 6 },
  trialNum: { color: colors.rose, fontSize: 56 },
  trialFree: { color: colors.rose },
  // The renewal price sits right under the headline so the offer is never ambiguous.
  trialThen: { fontSize: 17, fontWeight: '700', color: colors.ink, textAlign: 'center', marginTop: 6 },

  proof: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 },
  stars: { flexDirection: 'row', gap: 2 },
  starText: { color: colors.rose, fontSize: 14 },
  proofText: { fontSize: 13, fontWeight: '700', color: colors.muted },

  table: { marginTop: 32, backgroundColor: colors.card, borderRadius: 20, paddingVertical: 6, overflow: 'hidden' },
  tableHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  tableTitle: { fontSize: 13, fontWeight: '800', color: colors.ink },
  colHead: { width: 64, textAlign: 'center', fontSize: 13, fontWeight: '800', color: colors.muted },
  colPremium: { color: colors.rose },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 46 },
  tableLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  feature: { flex: 1, fontSize: 14, color: colors.ink, fontWeight: '600', paddingVertical: 10, paddingRight: 8 },
  col: { width: 64, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  colPremiumCell: { backgroundColor: colors.roseTint },
  dash: { color: colors.tertiary, fontSize: 16, fontWeight: '700' },

  plans: { marginTop: 32, flexDirection: 'row', gap: 12 },
  plansLoading: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 24 },
  plan: {
    flex: 1, alignItems: 'center', backgroundColor: colors.card, borderRadius: 20,
    borderWidth: 2, borderColor: colors.line, paddingHorizontal: 12, paddingTop: 24, paddingBottom: 16,
  },
  planOn: {
    borderColor: colors.rose, backgroundColor: colors.roseTint,
    shadowColor: colors.rose, shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4,
  },
  badge: {
    position: 'absolute', top: -12, alignSelf: 'center', backgroundColor: colors.rose, borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  badgeOff: { backgroundColor: colors.inverse },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  radio: {
    marginTop: 12, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.control, alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.rose },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.rose },
  planName: { fontSize: 15, fontWeight: '700', color: colors.muted },
  planNameOn: { color: colors.rose },
  planPrice: { fontSize: 26, fontWeight: '800', color: colors.ink, marginTop: 6, letterSpacing: -0.5 },
  planSub: { fontSize: 13, color: colors.muted, marginTop: 2, textAlign: 'center' },
  planMonthly: { fontSize: 13, color: colors.ink, fontWeight: '700', marginTop: 6 },
  save: { marginTop: 8, backgroundColor: colors.roseSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  saveText: { color: colors.rose, fontSize: 12, fontWeight: '800' },
  planTrial: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  planTrialText: { color: colors.good, fontSize: 12, fontWeight: '800' },
  noPay: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 20 },
  noPayCheck: { color: colors.good, fontWeight: '800' },
  noPayText: { fontSize: 15, fontWeight: '700', color: colors.ink },

  highlights: { marginTop: 28, gap: 12 },
  highlight: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: 20,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  highlightIcon: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center',
  },
  iconDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.rose },
  highlightTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  highlightBody: { fontSize: 14, color: colors.muted, marginTop: 2, lineHeight: 19 },

  timeline: { marginTop: 28, backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 4 },
  tlRow: { flexDirection: 'row', gap: 14 },
  tlRail: { alignItems: 'center', width: 30 },
  tlDotWrap: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  tlHalo: { position: 'absolute', width: 44, height: 44, borderRadius: 22, backgroundColor: colors.goodSoft },
  tlDot: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
  tlDotNow: { backgroundColor: colors.good },
  tlLine: { flex: 1, width: 3, borderRadius: 2, backgroundColor: colors.roseSoft, marginVertical: 4, minHeight: 22 },
  tlText: { flex: 1, paddingBottom: 20 },
  tlTextLast: { paddingBottom: 16 },
  tlWhen: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 4 },
  tlWhat: { fontSize: 14, color: colors.muted, marginTop: 2, lineHeight: 19 },

  gift: { alignItems: 'stretch' },
  giftCard: {
    marginTop: 32, alignItems: 'center', backgroundColor: colors.roseTint, borderRadius: 22, borderWidth: 2,
    borderColor: colors.rose, paddingTop: 26, paddingBottom: 20, paddingHorizontal: 16,
  },
  giftBadge: {
    position: 'absolute', top: -13, backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5,
  },
  giftBadgeText: { color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 },
  giftPlan: { fontSize: 16, fontWeight: '700', color: colors.muted },
  giftPrices: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 },
  giftOld: { fontSize: 18, color: colors.tertiary, textDecorationLine: 'line-through' },
  giftNew: { fontSize: 32, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  giftPer: { fontSize: 15, color: colors.muted },
  noThanks: { alignSelf: 'center', marginTop: 16, padding: 6 },
  noThanksText: { color: colors.muted, fontSize: 15, fontWeight: '600' },

  error: {
    color: colors.bad, backgroundColor: colors.badSoft, borderRadius: 12, padding: 12, marginTop: 16, fontSize: 14,
    lineHeight: 20, overflow: 'hidden',
  },
  cta: {
    backgroundColor: colors.rose, borderRadius: 999, height: 58, alignItems: 'center', justifyContent: 'center',
    marginTop: 20, shadowColor: colors.rose, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  ctaClip: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 999, overflow: 'hidden' },
  ctaOff: { opacity: 0.5, shadowOpacity: 0, elevation: 0 },
  ctaText: { color: '#fff', fontWeight: '800', fontSize: 17, letterSpacing: 0.2 },
  // Apple requires the billed amount to be clear and prominent, not fine print.
  ctaSub: { textAlign: 'center', color: colors.ink, fontSize: 15, fontWeight: '700', marginTop: 12 },

  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 24, flexWrap: 'wrap' },
  link: { color: colors.ink, fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },
  dot: { color: colors.tertiary },
  legal: { color: colors.tertiary, fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 14 },
  fine: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },

  noStore: {
    marginTop: 32, backgroundColor: colors.roseTint, borderRadius: 20, borderWidth: 1, borderColor: colors.line,
    paddingHorizontal: 20, paddingVertical: 22, gap: 8, alignItems: 'center',
  },
  noStoreIcon: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center',
    marginBottom: 4,
  },
  noStoreTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  noStoreCta: { alignSelf: 'stretch' },
}));
