import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getAvailablePurchases,
  isEligibleForIntroOfferIOS,
  isUserCancelledError,
  useIAP,
  type Purchase,
  type ProductSubscription,
} from 'expo-iap';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../AuthContext';
import { GlassIconButton } from '../components/GlassIconButton';
import { FadeIn, PressableScale, Pulse, Shimmer } from '../components/Motion';
import { Skeleton } from '../components/Skeleton';
import { tap } from '../haptics';
import { isSupabaseConfigured } from '../lib/supabase';
import { ALL_SKUS, Billing, GIFT_SKU, LEVELS, Level, SUBSCRIPTION_SKUS, iapAvailable } from '../iap';
import { openLegal } from '../legal';
import { useSubscription } from '../SubscriptionContext';
import { scriptFont, createStyles, useTheme } from '../theme';

type Icon = SymbolViewProps['name'];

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
  // Leaving first offers the gift (once); after that it really closes.
  const close = onClose && (() => (showGift || !offerGift() ? onClose() : undefined));
  // The gift is tapped for at the very bottom; it should open from the top, not halfway down.
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (showGift) scroller.current?.scrollTo({ y: 0, animated: false });
  }, [showGift]);

  return (
    <View style={styles.root}>
      {store ? (
        <Store
          scroller={scroller}
          showGift={showGift}
          onGiftReady={setGiftReady}
          // Cancelling Apple's sheet shows the gift once; with no gift to show, it leaves the paywall,
          // so there is always a way out (App Review rejects paywalls that trap the user).
          onPurchaseCancelled={() => {
            if (!showGift && !offerGift()) onClose?.();
            return true;
          }}
          onDeclineGift={() => (onClose ? onClose() : setShowGift(false))}
          onClose={close}
        />
      ) : (
        <ScrollView ref={scroller} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Hero icon={ICONS.crown} />
            <Header title={'Unlock Baddies\nPremium'} sub="Try every look on your own face before you buy a thing." />
            <SocialProof delay={240} />
            <Highlights />
            <Compare />
            <NoStore />
            {close && <Skip onPress={close} />}
        </ScrollView>
      )}
      {!store && close && <GlassClose onPress={close} />}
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

const native = Platform.OS !== 'web';
const SPARKS = 10;

const INTRO_MS = 2200;

/** First a "wait a moment…" beat with the wrapped gift shaking, then the offer itself. */
function GiftStage({ children }: { children: React.ReactNode }) {
  const [revealed, setRevealed] = useState(false);
  const [out] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const anim = Animated.sequence([
      Animated.delay(INTRO_MS),
      Animated.timing(out, { toValue: 0, duration: 280, easing: Easing.in(Easing.cubic), useNativeDriver: native }),
    ]);
    anim.start(({ finished }) => finished && setRevealed(true));
    return () => anim.stop();
  }, [out]);
  if (revealed) return <>{children}</>;
  return (
    <Animated.View style={{ flex: 1, justifyContent: 'center', opacity: out, transform: [{ scale: out.interpolate({ inputRange: [0, 1], outputRange: [1.08, 1] }) }] }}>
      <GiftIntro />
    </Animated.View>
  );
}

function GiftIntro() {
  const styles = useStyles();
  const [shake] = useState(() => new Animated.Value(0));
  useEffect(() => {
    tap('light');
    const one = Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 360, easing: Easing.linear, useNativeDriver: native }),
      Animated.timing(shake, { toValue: 0, duration: 0, useNativeDriver: native }),
      Animated.delay(180),
    ]);
    const loop = Animated.loop(one);
    loop.start();
    return () => loop.stop();
  }, [shake]);
  const rotate = shake.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['-6deg', '8deg', '-12deg', '6deg', '-6deg'] });
  const lift = shake.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -6, 0] });
  return (
    <View style={styles.giftIntro}>
      <FadeIn distance={8}>
        <View style={styles.hero}>
          <Pulse style={styles.heroGlowOuter} min={0.8}>
            {null}
          </Pulse>
          <Animated.View style={[styles.heroTile, { transform: [{ translateY: lift }, { rotate }] }]}>
            <SymbolView name={ICONS.gift} size={40} tintColor="#fff" fallback={<Text style={styles.heroFallback}>B</Text>} />
          </Animated.View>
        </View>
      </FadeIn>
      <FadeIn delay={250} duration={600}>
        <Text style={styles.title}>Wait a moment…</Text>
      </FadeIn>
      <FadeIn delay={900} duration={600}>
        <Text style={styles.sub}>There’s something new for you</Text>
      </FadeIn>
    </View>
  );
}

/** The gift arriving: it pops in with a bounce and a wiggle, and a ring of sparkles bursts out. */
function GiftHero() {
  const styles = useStyles();
  const [pop] = useState(() => new Animated.Value(0));
  const [wiggle] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0));
  useEffect(() => {
    tap('medium');
    const anim = Animated.sequence([
      Animated.parallel([
        Animated.spring(pop, { toValue: 1, friction: 5, tension: 40, useNativeDriver: native }),
        Animated.timing(burst, { toValue: 1, duration: 1100, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      ]),
      Animated.timing(wiggle, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: native }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [pop, wiggle, burst]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  const rotate = Animated.add(
    pop.interpolate({ inputRange: [0, 1], outputRange: [-40, -6] }),
    wiggle.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, 10, -8, 6, -3, 0] }),
  ).interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] });
  return (
    <View style={styles.hero}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: pop.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
        <Pulse style={styles.heroGlowOuter} min={0.86}>
          {null}
        </Pulse>
        <Pulse style={styles.heroGlowInner} min={0.94}>
          {null}
        </Pulse>
      </Animated.View>
      {Array.from({ length: SPARKS }, (_, i) => {
        const a = (i / SPARKS) * Math.PI * 2;
        const far = i % 2 ? 66 : 80;
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={[
              styles.spark,
              i % 3 === 0 && styles.sparkGold,
              {
                opacity: burst.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * far] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * far] }) },
                  { scale: burst.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.2, 0.6] }) },
                ],
              },
            ]}
          />
        );
      })}
      <Animated.View style={[styles.heroTile, { transform: [{ scale }, { rotate }] }]}>
        <SymbolView name={ICONS.gift} size={40} tintColor="#fff" fallback={<Text style={styles.heroFallback}>B</Text>} />
      </Animated.View>
    </View>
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

// What Premium unlocks, as a 2×2 grid of tinted tiles.
const HIGHLIGHTS: { icon: Icon; title: string; body: string; tint: string; bg: string }[] = [
  {
    icon: { ios: 'wand.and.stars', android: 'auto_fix_high', web: 'auto_fix_high' },
    title: 'Glam on your face',
    body: 'Any look, step by step, on your selfie.',
    tint: '#D9467A', bg: '#FCE8EF',
  },
  {
    icon: { ios: 'faceid', android: 'face', web: 'face' },
    title: 'Your potential',
    body: 'Scan today and see your best look.',
    tint: '#8B5CF6', bg: '#F1EBFE',
  },
  {
    icon: { ios: 'paintpalette.fill', android: 'palette', web: 'palette' },
    title: 'Undertone match',
    body: 'Found from your scan, shades to match.',
    tint: '#D97706', bg: '#FDF1E2',
  },
  {
    icon: { ios: 'bell.badge.fill', android: 'notifications_active', web: 'notifications_active' },
    title: 'Routine & reminders',
    body: 'Your plan, plus alerts before products expire.',
    tint: '#0F9D8A', bg: '#E3F5F1',
  },
];

function Highlights() {
  const styles = useStyles();
  return (
    <View style={styles.highlights}>
      {HIGHLIGHTS.map((h, i) => (
        <FadeIn key={h.title} delay={300 + i * 90} style={styles.highlight}>
          <View style={[styles.highlightIcon, { backgroundColor: h.bg }]}>
            <SymbolView name={h.icon} size={20} tintColor={h.tint} fallback={<View style={styles.iconDot} />} />
          </View>
          <Text style={styles.highlightTitle}>{h.title}</Text>
          <Text style={styles.highlightBody}>{h.body}</Text>
        </FadeIn>
      ))}
    </View>
  );
}

/** Free, Premium and Pro side by side: Pro is Premium with a Glam scan every day. */
function Compare({ tiers }: { tiers?: boolean }) {
  const styles = useStyles();
  if (tiers) {
    const [premium, pro] = LEVELS;
    return (
      <FadeIn delay={500} style={styles.table}>
        <View style={styles.tableHead}>
          <Text style={[styles.tableTitle, { flex: 1 }]}>Compare plans</Text>
          <Text style={[styles.colHead, styles.colNarrow]}>Free</Text>
          <Text style={[styles.colHead, styles.colNarrow, styles.colPremium]}>{premium.name}</Text>
          <Text style={[styles.colHead, styles.colNarrow, styles.colPremium]}>{pro.name}</Text>
        </View>
        <View style={styles.tableRow}>
          <Text style={styles.feature}>Glam scans a week</Text>
          <View style={[styles.col, styles.colNarrow]}><Dash /></View>
          <View style={[styles.col, styles.colNarrow, styles.colPremiumCell]}>
            <Text style={styles.scanCount}>{premium.scansPerWeek}</Text>
          </View>
          <View style={[styles.col, styles.colNarrow, styles.colPremiumCell]}>
            <Text style={styles.scanCount}>{pro.scansPerWeek}</Text>
          </View>
        </View>
        {FEATURES.map((f) => (
          <View key={f.title} style={[styles.tableRow, styles.tableLine]}>
            <Text style={styles.feature}>{f.title}</Text>
            <View style={[styles.col, styles.colNarrow]}>{f.free ? <Check /> : <Dash />}</View>
            <View style={[styles.col, styles.colNarrow, styles.colPremiumCell]}><Check premium /></View>
            <View style={[styles.col, styles.colNarrow, styles.colPremiumCell]}><Check premium /></View>
          </View>
        ))}
      </FadeIn>
    );
  }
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
function Cta({ label, sub, onPress, disabled, busy, flush }: { label: string; sub?: string; onPress?: () => void; disabled?: boolean; busy?: boolean; flush?: boolean }) {
  const styles = useStyles();
  return (
    <PressableScale
      style={[styles.cta, flush && styles.ctaFlush, sub && styles.ctaTall, disabled && styles.ctaOff]}
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.ctaClip} pointerEvents="none">
        {!disabled && <Shimmer width={420} color="rgba(255,255,255,0.22)" />}
      </View>
      {busy ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <>
          <Text style={styles.ctaText}>{label}</Text>
          {sub && <Text style={styles.ctaInner}>{sub}</Text>}
        </>
      )}
    </PressableScale>
  );
}

type StoreProps = {
  scroller: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  showGift: boolean;
  onGiftReady: (ready: boolean) => void;
  /** Apple's payment sheet was cancelled; returns true if the gift offer is now showing. */
  onPurchaseCancelled: () => boolean;
  onDeclineGift: () => void;
  /** The X top right: offers the gift once, then leaves. */
  onClose?: () => void;
};

function Store({ scroller, showGift, onGiftReady, onPurchaseCancelled, onDeclineGift, onClose }: StoreProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { session } = useAuth();
  const { verifyTransaction } = useSubscription();
  // Premium or Pro, by the month or the year (yearly picked by default). Every plan has the free trial,
  // so Lifetime (a one-time purchase, which can't have one) isn't sold here; old buyers keep it via ALL_SKUS.
  const [billing, setBilling] = useState<Billing>('yearly');
  const [level, setLevel] = useState<Level>('premium');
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

  // Ask Apple for the plans; if nothing comes back in 10 seconds, say so and offer to try again
  // (usually the subscriptions aren't set up in App Store Connect yet, or there's no connection).
  const [attempt, setAttempt] = useState(0);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!connected) return;
    fetchProducts({ skus: [...SUBSCRIPTION_SKUS, GIFT_SKU], type: 'subs' })
      .catch((e) => setError(String(e)));
    const timer = setTimeout(() => setSlow(true), 10000);
    return () => clearTimeout(timer);
  }, [connected, fetchProducts, attempt]);
  const retry = () => {
    setSlow(false);
    setError(null);
    setAttempt((n) => n + 1);
  };

  const plans = SUBSCRIPTION_SKUS.map((id) => subscriptions.find((s) => s.id === id)).filter(
    (p): p is ProductSubscription => !!p,
  );
  const sub = (l: Level, b: Billing) => subscriptions.find((s) => s.id === LEVELS.find((x) => x.key === l)!.sku[b]);
  const plan = sub(level, billing);
  // How much cheaper annual is than 12 months of the same level, from the real prices.
  const annualOffFor = (l: Level) => {
    const y = sub(l, 'yearly');
    return y ? savings(y, plans.filter((p) => LEVELS.find((x) => x.key === l)!.sku.monthly === p.id)) : 0;
  };
  const annualOff = annualOffFor(level);
  // What a year costs paying monthly (12 × the monthly price), shown next to the yearly price.
  const yearOfMonthly = (l: Level) => {
    const m = sub(l, 'monthly');
    return m?.price ? money(m.price * 12, m.currency) : null;
  };

  // The gift: only when the App Store has the product and it really is cheaper than the regular yearly plan.
  // The gift is Pro. Its discount is shown against a year of Pro paid monthly (12 monthly payments),
  // so a gift priced at $67.99 reads "72% off" (and is well under Pro yearly at $167.99).
  const yearly = sub('pro', 'yearly');
  const monthly = sub('pro', 'monthly');
  const gift = subscriptions.find((s) => s.id === GIFT_SKU);
  const giftBase = monthly?.price ? monthly.price * 12 : yearly?.price;
  const giftOff = giftBase && gift?.price ? Math.round((1 - gift.price / giftBase) * 100) : 0;
  const giftReady = !!gift && !!yearly?.price && !!gift.price && gift.price < yearly.price && giftOff > 0;
  const giftOld = (giftBase && money(giftBase, gift?.currency)) || yearly?.displayPrice;
  useEffect(() => onGiftReady(giftReady), [giftReady, onGiftReady]);

  // Only offer the free trial to people Apple will actually give it to (one trial per subscription group).
  const groupId = plans.map((p) => (isIos(p) ? p.subscriptionGroupIdIOS : null)).find((g) => !!g) ?? null;
  const [eligible, setEligible] = useState<{ group: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!groupId) return;
    let live = true;
    isEligibleForIntroOfferIOS(groupId)
      .then((ok) => live && setEligible({ group: groupId, ok }))
      .catch(() => live && setEligible({ group: groupId, ok: true }));
    return () => {
      live = false;
    };
  }, [groupId]);
  const trialOk = !!eligible && eligible.group === groupId && eligible.ok;
  const trialFor = (p: ProductSubscription) => (trialOk ? freeTrial(p) : null);
  const trial = plan ? trialFor(plan) : null;

  const buy = async (p: { id: string } | undefined) => {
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
      <GiftStage>
      <ScrollView
        ref={scroller}
        contentContainerStyle={[styles.scroll, styles.scrollUnderBar, styles.grow]}
        showsVerticalScrollIndicator={false}
      >
      <View style={styles.gift}>
        <View style={styles.giftTimer}>
          <GiftTimer />
        </View>
        <GiftHero />
        <FadeIn delay={350} duration={600}>
          <Text style={styles.eyebrow}>Wait!</Text>
          <Text style={styles.trialBig} numberOfLines={1} adjustsFontSizeToFit>
            A <Text style={styles.giftWord}>gift</Text> for you
          </Text>
          <Text style={styles.sub}>Here’s {giftOff}% off a year of Baddies Pro, just for you.</Text>
        </FadeIn>
        <FadeIn delay={700} duration={600} style={styles.giftCard}>
          <View style={styles.giftBadge}>
            <Text style={styles.giftBadgeText}>
              {giftOff}% OFF{giftTrial ? ` · ${trialLabel(giftTrial).toUpperCase()} FREE` : ''}
            </Text>
          </View>
          <Text style={styles.giftPlan}>Yearly</Text>
          <View style={styles.giftPrices}>
            <Text style={styles.giftOld}>{giftOld}</Text>
            <Text style={styles.giftNew}>{gift.displayPrice}</Text>
            <Text style={styles.giftPer}>/ {period(gift)}</Text>
          </View>
          {perMonth(gift) && (
            <Text style={styles.planSub}>
              Only {perMonth(gift)} a month{monthly ? `, vs ${monthly.displayPrice} paying monthly` : ''}
            </Text>
          )}
        </FadeIn>
        {error && <Text style={styles.error}>{error}</Text>}
        {/* Pushed to the bottom of the page, just above the floating button. */}
        <View style={styles.giftLegal}>
          <Legal onRestore={restore} restoring={busy === 'restore'} />
        </View>
      </View>
      </ScrollView>
      {/* Pinned to the screen, not the page: the X top right, the button floating at the bottom. */}
      <GlassClose onPress={onDeclineGift} label="No thanks, close" />
      <FadeIn delay={950} duration={600} style={styles.bar}>
        <Cta
          flush
          label={`Claim my ${giftOff}% off`}
          sub={`${giftTrial ? `${trialLabel(giftTrial)} free, then ` : ''}${gift.displayPrice} / ${period(gift)} · Cancel anytime`}
          onPress={() => buy(gift)}
          disabled={!!busy}
          busy={busy === 'buy'}
        />
      </FadeIn>
      </GiftStage>
    );
  }

  const days = trialDays(trial);
  return (
    <>
    <ScrollView
      ref={scroller}
      contentContainerStyle={[styles.scroll, plan && styles.scrollUnderBar]}
      showsVerticalScrollIndicator={false}
    >
      <Hero icon={ICONS.crown} />
      {trial && plan ? (
        <TrialHeader trial={trial} price={plan.displayPrice} per={period(plan)} />
      ) : (
        <Header title={'Unlock Baddies\nPremium'} sub="Your face, your looks, your skin. All of it, unlocked." />
      )}
      <SocialProof delay={200} />
      {trial && plan && days ? <Timeline days={days} price={plan.displayPrice} /> : <Highlights />}

      <FadeIn delay={420} style={styles.plans}>
        {!connected || plans.length === 0 ? (
          slow && plans.length === 0 ? (
            <View style={styles.plansLoading}>
              <Text style={styles.fine}>Couldn’t load plans from the App Store.</Text>
              <Pressable onPress={retry} hitSlop={8} accessibilityRole="button">
                <Text style={styles.retry}>Try again</Text>
              </Pressable>
              {/* No plans means nothing to buy: never leave them stuck here. */}
              <Pressable onPress={onDeclineGift} hitSlop={8} accessibilityRole="button">
                <Text style={styles.fine}>Not now</Text>
              </Pressable>
            </View>
          ) : (
            // Loading: the Plus/Pro switch, two plans and the button, in grey.
            <View style={{ gap: 12 }} accessibilityLabel="Loading plans" accessible>
              <Skeleton height={44} radius={22} />
              <Skeleton height={72} radius={20} />
              <Skeleton height={72} radius={20} />
              <Skeleton height={56} radius={28} />
            </View>
          )
        ) : (
          <>
          <View style={styles.levels} accessibilityRole="radiogroup">
            {LEVELS.map((l) => {
              const on = level === l.key;
              return (
                <Pressable
                  key={l.key}
                  onPress={() => setLevel(l.key)}
                  style={[styles.levelTab, on && styles.levelTabOn]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.levelName, on && styles.levelNameOn]}>{l.name}</Text>
                  <Text style={[styles.levelScans, on && styles.levelScansOn]}>
                    {l.scansPerWeek} scans a week
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.planRow}>
            {(['monthly', 'yearly'] as const).map((b) => {
              const p = sub(level, b);
              if (!p) return null;
              const on = billing === b;
              const t = trialFor(p);
              return (
                <PressableScale
                  key={b}
                  onPress={() => setBilling(b)}
                  style={[styles.planCard, on && styles.planCardOn]}
                  scaleTo={0.97}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  {t ? (
                    <View style={[styles.planBadge, !on && styles.planBadgeOff]}>
                      <Text style={[styles.planBadgeText, !on && styles.planBadgeTextOff]}>{trialLabel(t).toUpperCase()} FREE</Text>
                    </View>
                  ) : b === 'yearly' && annualOff > 0 ? (
                    <View style={[styles.planBadge, !on && styles.planBadgeOff]}>
                      <Text style={[styles.planBadgeText, !on && styles.planBadgeTextOff]}>SAVE {annualOff}%</Text>
                    </View>
                  ) : null}
                  <Text style={styles.planName}>{b === 'monthly' ? 'Monthly' : 'Yearly'}</Text>
                  <Text style={styles.planPrice}>{b === 'yearly' ? (perMonth(p) ?? p.displayPrice) : p.displayPrice}</Text>
                  <Text style={styles.planPer}>/mo</Text>
                  <Text style={styles.planPer}>
                    {b === 'yearly' && yearOfMonthly(level) && (
                      <Text style={styles.planStrike}>{yearOfMonthly(level)} </Text>
                    )}
                    {b === 'yearly' ? p.displayPrice : yearOfMonthly(level) ?? ''}/yr
                  </Text>
                  {b === 'yearly' && annualOff > 0 && <Text style={styles.planSave}>Save {annualOff}%</Text>}
                  <View style={[styles.planCheck, on && styles.planCheckOn]}>
                    {on && <SymbolView name={ICONS.check} size={12} weight="bold" tintColor="#fff" fallback={null} />}
                  </View>
                </PressableScale>
              );
            })}
          </View>
          </>
        )}
      </FadeIn>

      {trial && (
        <Text style={styles.anyPlan}>Whichever plan you choose, your first {trialLabel(trial).replace(/^1 /, '')} is free</Text>
      )}
      {trial && (
        <View style={styles.noPay}>
          <SymbolView name={ICONS.check} size={14} weight="bold" tintColor={colors.good} fallback={<Text style={styles.noPayCheck}>✓</Text>} />
          <Text style={styles.noPayText}>No payment due now · Cancel anytime</Text>
        </View>
      )}

      {plans.length > 0 && <Compare tiers />}

      {error && <Text style={styles.error}>{error}</Text>}

      <Legal onRestore={restore} restoring={busy === 'restore'} />
    </ScrollView>
    {onClose && <GlassClose onPress={onClose} />}
    {/* The button stays put at the bottom while the page scrolls under it. */}
    {plan && (
      <View style={styles.bar}>
        <Cta
          flush
          label={trial ? `Start my ${trialLabel(trial).replace(/s$/, '').replace(' ', '-')} free trial` : 'Continue'}
          sub={`${trial ? 'Then ' : ''}${plan.displayPrice} / ${period(plan)} · Cancel anytime`}
          onPress={() => buy(plan)}
          disabled={!!busy}
          busy={busy === 'buy'}
        />
      </View>
    )}
    </>
  );
}

/** The glass X, pinned to the top right while the page scrolls under it. */
function GlassClose({ onPress, label = 'Close' }: { onPress: () => void; label?: string }) {
  const styles = useStyles();
  return (
    <View style={styles.giftClose}>
      <GlassIconButton raised icon={ICONS.close} onPress={onPress} accessibilityLabel={label} />
    </View>
  );
}

/** The quiet way out, at the very bottom (instead of a close button). */
function Skip({ onPress, label = 'Not now, continue with limited features' }: { onPress: () => void; label?: string }) {
  const styles = useStyles();
  return (
    <Pressable hitSlop={10} onPress={onPress} style={styles.skip} accessibilityRole="button">
      <Text style={styles.skipText}>{label}</Text>
    </Pressable>
  );
}

const GIFT_HOURS = 3;
const GIFT_DEADLINE_KEY = 'baddies.giftDeadline';

/** "Offer ends in 2:59:59": 3 hours from when the gift first shows, kept across app restarts. */
function GiftTimer() {
  return <Countdown storageKey={GIFT_DEADLINE_KEY} hours={GIFT_HOURS} label="Offer ends in" delay={150} />;
}

/** A countdown that keeps its deadline on the phone, so reopening doesn't restart it. */
function Countdown({ storageKey, hours, label, delay = 140 }: { storageKey: string; hours: number; label: string; delay?: number }) {
  const styles = useStyles();
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        const saved = Number(raw);
        if (saved > Date.now()) return setDeadline(saved);
        const next = Date.now() + hours * 3600_000;
        setDeadline(next);
        AsyncStorage.setItem(storageKey, String(next)).catch(() => {});
      })
      .catch(() => setDeadline(Date.now() + hours * 3600_000));
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [storageKey, hours]);
  if (!deadline || !now) return null;
  const left = Math.max(0, Math.round((deadline - now) / 1000));
  const h = Math.floor(left / 3600);
  const m = String(Math.floor((left % 3600) / 60)).padStart(2, '0');
  const sec = String(left % 60).padStart(2, '0');
  return (
    <FadeIn delay={delay} style={styles.timer}>
      <SymbolView name={{ ios: 'clock.fill', android: 'schedule', web: 'schedule' }} size={20} tintColor="#fff" fallback={null} />
      <Text style={styles.timerText} accessibilityLabel={`${label} ${h} hours ${Number(m)} minutes`}>
        {left > 0 ? `${label} ${h}:${m}:${sec}` : 'Last chance'}
      </Text>
    </FadeIn>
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
      fallback={<Text style={{ color: tint, fontWeight: '600' }}>✓</Text>}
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
        Renews automatically unless cancelled 24h before it ends. Cancel anytime in Settings.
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
/** A price in the product's currency, or null if it can't be formatted. */
function money(amount: number, currency: string | undefined): string | null {
  if (!currency) return null;
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return null;
  }
}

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
  planRow: { flexDirection: 'row', gap: 12, paddingTop: 22 },
  levels: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 18, padding: 4, gap: 4 },
  levelTab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 14 },
  levelTabOn: { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  levelName: { fontSize: 15, fontWeight: '600', color: colors.muted },
  levelNameOn: { color: colors.ink },
  levelScans: { fontSize: 12, color: colors.tertiary, marginTop: 2 },
  levelScansOn: { color: colors.rose, fontWeight: '600' },
  planCard: {
    flex: 1, borderRadius: 22, borderCurve: 'continuous', borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card,
    paddingHorizontal: 16, paddingTop: 22, paddingBottom: 16, minHeight: 132,
  },
  planCardOn: { borderColor: colors.ink, backgroundColor: colors.card },
  planBadge: {
    position: 'absolute', top: -12, left: 14, right: 14,
    backgroundColor: colors.ink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignItems: 'center',
  },
  planBadgeOff: { backgroundColor: colors.fill },
  planBadgeText: { color: colors.bg, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  planBadgeTextOff: { color: colors.muted },
  planName: { fontSize: 16, fontWeight: '600', color: colors.ink },
  planPrice: { fontSize: 24, fontWeight: '800', color: colors.ink, marginTop: 8, letterSpacing: -0.5 },
  planPer: { fontSize: 13, color: colors.muted, marginTop: 2 },
  planStrike: { color: colors.tertiary, textDecorationLine: 'line-through' },
  planSave: { fontSize: 12, fontWeight: '700', color: colors.good, marginTop: 4 },
  planCheck: {
    position: 'absolute', right: 12, bottom: 14, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.line,
    alignItems: 'center', justifyContent: 'center',
  },
  planCheckOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  close: { position: 'absolute', top: 10, right: 20, zIndex: 2 },
  flex: { flex: 1 },
  retry: { fontSize: 15, fontWeight: '600', color: colors.rose, marginTop: 4 },
  // Runs under the (hidden) status bar and the home indicator, so nothing cuts the page off.
  scroll: { paddingHorizontal: 24, paddingTop: 64, paddingBottom: 48 },
  // Room for the pinned button bar, so the last of the page can scroll out from under it.
  scrollUnderBar: { paddingBottom: 120 },
  // Nothing behind it: the button floats straight over the page.
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24, paddingBottom: 34 },

  hero: { alignSelf: 'center', width: 148, height: 148, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  heroGlowOuter: { position: 'absolute', width: 148, height: 148, borderRadius: 74, backgroundColor: `${colors.rose}1F` },
  heroGlowInner: { position: 'absolute', width: 112, height: 112, borderRadius: 56, backgroundColor: colors.roseSoft },
  heroTile: {
    width: 80, height: 80, borderRadius: 26, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.rose, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8,
    transform: [{ rotate: '-6deg' }],
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  giftIntro: { minHeight: 620, alignItems: 'center', justifyContent: 'center', gap: 10 },
  spark: { position: 'absolute', width: 9, height: 9, borderRadius: 5, backgroundColor: colors.rose },
  sparkGold: { backgroundColor: '#F5A524' },
  heroFallback: { fontFamily: scriptFont, fontSize: 34, lineHeight: 52, color: '#fff' },

  logo: { fontFamily: scriptFont, fontSize: 28, lineHeight: 46, color: colors.rose, textAlign: 'center' },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '600', color: colors.ink, textAlign: 'center', letterSpacing: -0.8 },
  sub: { fontSize: 16, color: colors.muted, textAlign: 'center', lineHeight: 22, marginTop: 10, paddingHorizontal: 8 },

  eyebrow: {
    fontSize: 13, fontWeight: '600', color: colors.rose, textAlign: 'center', letterSpacing: 1.2, textTransform: 'uppercase',
    marginTop: 4,
  },
  trialBig: { fontSize: 44, lineHeight: 52, fontWeight: '600', color: colors.ink, textAlign: 'center', letterSpacing: -1.2, marginTop: 6 },
  trialNum: { color: colors.rose, fontSize: 56 },
  trialFree: { color: colors.rose },
  // The renewal price sits right under the headline so the offer is never ambiguous.
  trialThen: { fontSize: 17, fontWeight: '700', color: colors.ink, textAlign: 'center', marginTop: 6 },

  proof: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 },
  stars: { flexDirection: 'row', gap: 2 },
  proofText: { fontSize: 13, fontWeight: '700', color: colors.muted },

  table: { marginTop: 32, backgroundColor: colors.card, borderRadius: 20, paddingVertical: 6, overflow: 'hidden' },
  tableHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  tableTitle: { fontSize: 13, fontWeight: '600', color: colors.ink },
  colHead: { width: 64, textAlign: 'center', fontSize: 13, fontWeight: '600', color: colors.muted },
  colPremium: { color: colors.rose },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 46 },
  tableLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  feature: { flex: 1, fontSize: 14, color: colors.ink, fontWeight: '600', paddingVertical: 10, paddingRight: 8 },
  col: { width: 64, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  colPremiumCell: { backgroundColor: colors.roseTint },
  colNarrow: { width: 58 },
  scanCount: { fontSize: 16, fontWeight: '800', color: colors.rose },
  dash: { color: colors.tertiary, fontSize: 16, fontWeight: '700' },

  plans: { marginTop: 28 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.control, alignItems: 'center', justifyContent: 'center' },
  plansLoading: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 24 },
  plan: {
    flex: 1, alignItems: 'center', backgroundColor: colors.card, borderRadius: 20,
    borderWidth: 2, borderColor: colors.line, paddingHorizontal: 12, paddingTop: 24, paddingBottom: 16,
  },
  badge: {
    position: 'absolute', top: -12, alignSelf: 'center', backgroundColor: colors.rose, borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  planSub: { fontSize: 13, color: colors.muted, marginTop: 2, textAlign: 'center' },
  anyPlan: { fontSize: 14, fontWeight: '600', color: colors.rose, textAlign: 'center', marginTop: 18 },
  noPay: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 },
  noPayCheck: { color: colors.good, fontWeight: '600' },
  noPayText: { fontSize: 15, fontWeight: '700', color: colors.ink },

  highlights: { marginTop: 24, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  highlight: {
    width: '48.5%', backgroundColor: colors.card, borderRadius: 22, borderCurve: 'continuous', padding: 14,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  highlightIcon: {
    width: 40, height: 40, borderRadius: 13, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  iconDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.rose },
  highlightTitle: { fontSize: 15, fontWeight: '600', color: colors.ink },
  highlightBody: { fontSize: 13, color: colors.muted, marginTop: 3, lineHeight: 17 },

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
  tlWhen: { fontSize: 16, fontWeight: '600', color: colors.ink, marginTop: 4 },
  tlWhat: { fontSize: 14, color: colors.muted, marginTop: 2, lineHeight: 19 },

  gift: { alignItems: 'stretch', flex: 1 },
  grow: { flexGrow: 1 },
  giftLegal: { marginTop: 'auto' },
  // First on the page, just below the X. Its height is held while the deadline loads, so nothing jumps.
  giftTimer: { minHeight: 48, marginTop: 44, marginBottom: 14 },
  giftWord: { color: colors.rose },
  giftClose: { position: 'absolute', top: 56, right: 20, zIndex: 2 },
  giftCard: {
    marginTop: 32, alignItems: 'center', backgroundColor: colors.roseTint, borderRadius: 22, borderWidth: 2,
    borderColor: colors.rose, paddingTop: 26, paddingBottom: 20, paddingHorizontal: 16,
  },
  giftBadge: {
    position: 'absolute', top: -13, backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5,
  },
  giftBadgeText: { color: '#fff', fontWeight: '600', fontSize: 13, letterSpacing: 0.5 },
  giftPlan: { fontSize: 16, fontWeight: '700', color: colors.muted },
  giftPrices: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 },
  giftOld: { fontSize: 18, color: colors.tertiary, textDecorationLine: 'line-through' },
  giftNew: { fontSize: 32, fontWeight: '600', color: colors.ink, letterSpacing: -0.5 },
  giftPer: { fontSize: 15, color: colors.muted },
  skip: { alignSelf: 'center', marginTop: 18, padding: 6 },
  skipText: { color: colors.tertiary, fontSize: 12, textAlign: 'center' },
  timer: {
    alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.rose, borderRadius: 999,
    paddingHorizontal: 22, paddingVertical: 11,
  },
  timerText: { color: '#fff', fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },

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
  ctaFlush: { marginTop: 0 },
  // Two lines: the action, and under it what it costs (Apple wants the billed amount clear, not fine print).
  ctaTall: { height: 66 },
  ctaInner: { color: 'rgba(255,255,255,0.92)', fontSize: 13, fontWeight: '600', marginTop: 2 },
  ctaText: { color: '#fff', fontWeight: '600', fontSize: 17, letterSpacing: 0.2 },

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
