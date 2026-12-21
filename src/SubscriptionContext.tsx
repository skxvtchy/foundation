import { getAvailablePurchases, initConnection } from 'expo-iap';
import { createContext, ReactNode, use, useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useAuth } from './AuthContext';
import { ALL_SKUS, iapAvailable } from './iap';
import { isSupabaseConfigured, supabase } from './lib/supabase';

type Subscription = {
  /** False while the signed-in user's status is loading. */
  ready: boolean;
  active: boolean;
  refresh: () => Promise<void>;
  /** Sends an App Store transaction to Supabase, which checks it with Apple. Returns whether it's active. */
  verifyTransaction: (transactionId: string, auto?: boolean) => Promise<boolean>;
  /** Development only, when purchases can't work (Expo Go, web, or no Supabase yet): lets you past the paywall. */
  skipForDev?: () => void;
  /** Development builds only: treat this phone as subscribed, to preview premium features (the plan, etc.). */
  devPremium: boolean;
  setDevPremium?: (on: boolean) => void;
};

const SubscriptionContext = createContext<Subscription | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  // status[userId] = whether that user is subscribed; missing = still loading.
  const [status, setStatus] = useState<Record<string, boolean>>({});
  const [devSkipped, setDevSkipped] = useState(false);
  const [devPremium, setDevPremium] = useState(false);

  // Asks Supabase whether this user has an unexpired, unrevoked App Store subscription.
  const load = useCallback(
    (id: string) =>
      Promise.resolve(supabase.rpc('has_active_subscription')).then(
        ({ data, error }) => setStatus((s) => ({ ...s, [id]: !error && data === true })),
        () => setStatus((s) => ({ ...s, [id]: false })),
      ),
    [],
  );

  // Check on sign-in and every time the app comes back to the foreground, so renewals,
  // expirations and refunds (recorded by the App Store notifications webhook) show up without a restart.
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;
    let live = true;
    const check = () =>
      Promise.resolve(supabase.rpc('has_active_subscription')).then(
        ({ data, error }) => {
          if (!live) return;
          const active = !error && data === true;
          setStatus((s) => ({ ...s, [userId]: active }));
          // Not active on the server: a purchase may have finished while the paywall was closed
          // (Ask to Buy, a dropped connection, another device). Check the App Store quietly.
          if (!active && !error) void syncFromStore(userId, live);
        },
        () => live && setStatus((s) => ({ ...s, [userId]: false })),
      );
    const syncFromStore = async (id: string, stillLive: boolean) => {
      if (!iapAvailable || !stillLive) return;
      try {
        await initConnection();
        const owned = (await getAvailablePurchases())
          .filter((p) => ALL_SKUS.includes(p.productId))
          .sort((a, b) => (b.transactionDate ?? 0) - (a.transactionDate ?? 0));
        if (!owned[0]) return;
        const { data } = await supabase.functions.invoke('verify-purchase', { body: { transactionId: owned[0].id, auto: true } });
        if (live && data?.active === true) setStatus((s) => ({ ...s, [id]: true }));
      } catch {
        // Offline or StoreKit unavailable: the next foreground tries again.
      }
    };
    void check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, [userId]);

  const value: Subscription = {
    ready: !isSupabaseConfigured || !userId || userId in status,
    // Everyone goes through the paywall; it only opens with a confirmed App Store subscription.
    active: devSkipped || (__DEV__ && devPremium) || (!!userId && status[userId] === true),
    refresh: async () => {
      if (userId) await load(userId);
    },
    verifyTransaction: async (transactionId, auto) => {
      const { data, error } = await supabase.functions.invoke('verify-purchase', { body: { transactionId, auto } });
      if (error) {
        // Show the server's reason ("Missing secret…", "App Store API 401…"), not "non-2xx status code".
        const reason = await (error as { context?: Response }).context?.json?.().then((b: { error?: string }) => b?.error).catch(() => null);
        throw new Error(`Couldn’t confirm your purchase: ${reason ?? error.message}`);
      }
      const active = data?.active === true;
      if (userId) setStatus((s) => ({ ...s, [userId]: active }));
      return active;
    },
    skipForDev: __DEV__ && (!iapAvailable || !isSupabaseConfigured) ? () => setDevSkipped(true) : undefined,
    devPremium: __DEV__ && devPremium,
    setDevPremium: __DEV__ ? setDevPremium : undefined,
  };

  return <SubscriptionContext value={value}>{children}</SubscriptionContext>;
}

export function useSubscription(): Subscription {
  const sub = use(SubscriptionContext);
  if (!sub) throw new Error('useSubscription must be used inside SubscriptionProvider');
  return sub;
}
