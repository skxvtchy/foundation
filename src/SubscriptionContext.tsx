import AsyncStorage from '@react-native-async-storage/async-storage';
import { finishTransaction, getAvailablePurchases, initConnection } from 'expo-iap';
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

/** How long a confirmed subscription keeps the app unlocked while the server can't be reached. */
const OFFLINE_DAYS = 7;
const cacheKey = (userId: string) => `baddies.subscribed.${userId}`;

/** Remembers the server's last answer, for launches with no connection. */
function remember(userId: string, active: boolean) {
  const saved = active ? AsyncStorage.setItem(cacheKey(userId), String(Date.now())) : AsyncStorage.removeItem(cacheKey(userId));
  saved.catch(() => {});
}

async function wasActive(userId: string): Promise<boolean> {
  const at = Number(await AsyncStorage.getItem(cacheKey(userId)).catch(() => null));
  return at > 0 && Date.now() - at < OFFLINE_DAYS * 24 * 3600_000;
}

/** Whether Supabase has an unexpired, unrevoked subscription for the caller. Null when it couldn't be asked. */
async function askServer(): Promise<boolean | null> {
  try {
    const { data, error } = await supabase.rpc('has_active_subscription');
    return error ? null : data === true;
  } catch {
    return null;
  }
}

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  // status[userId] = whether that user is subscribed; missing = still loading.
  const [status, setStatus] = useState<Record<string, boolean>>({});
  const [devSkipped, setDevSkipped] = useState(false);
  const [devPremium, setDevPremium] = useState(false);

  // A failed check is not a "no": keep what we knew, or what the server last said on this phone,
  // so a subscriber with a bad connection isn't locked out and sent to the paywall.
  const load = useCallback(async (id: string, isLive: () => boolean = () => true) => {
    const active = await askServer();
    const known = active ?? (await wasActive(id));
    if (!isLive()) return active;
    if (active !== null) remember(id, active);
    setStatus((s) => (active === null && id in s ? s : { ...s, [id]: known }));
    return active;
  }, []);

  // Check on sign-in and every time the app comes back to the foreground, so renewals,
  // expirations and refunds (recorded by the App Store notifications webhook) show up without a restart.
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;
    let live = true;
    const check = async () => {
      const active = await load(userId, () => live);
      // Not active on the server: a purchase may have finished while the paywall was closed
      // (Ask to Buy, a dropped connection, another device). Check the App Store quietly.
      if (live && active === false) void syncFromStore(userId);
    };
    const syncFromStore = async (id: string) => {
      if (!iapAvailable) return;
      try {
        await initConnection();
        const owned = (await getAvailablePurchases())
          .filter((p) => ALL_SKUS.includes(p.productId))
          .sort((a, b) => (b.transactionDate ?? 0) - (a.transactionDate ?? 0));
        if (!owned[0]) return;
        const { data } = await supabase.functions.invoke('verify-purchase', { body: { transactionId: owned[0].id, auto: true } });
        if (data?.active !== true) return;
        remember(id, true);
        if (live) setStatus((s) => ({ ...s, [id]: true }));
        // The server has it, so StoreKit can stop redelivering it.
        await finishTransaction({ purchase: owned[0], isConsumable: false });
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
  }, [userId, load]);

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
      if (userId) {
        remember(userId, active);
        setStatus((s) => ({ ...s, [userId]: active }));
      }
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
