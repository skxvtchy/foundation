import { createContext, ReactNode, use, useCallback, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { iapAvailable } from './iap';
import { isSupabaseConfigured, supabase } from './lib/supabase';

type Subscription = {
  /** False while the signed-in user's status is loading. */
  ready: boolean;
  active: boolean;
  refresh: () => Promise<void>;
  /** Sends an App Store transaction to Supabase, which checks it with Apple. Returns whether it's active. */
  verifyTransaction: (transactionId: string) => Promise<boolean>;
  /** Development only, when purchases can't work (Expo Go, web, or no Supabase yet): lets you past the paywall. */
  skipForDev?: () => void;
};

const SubscriptionContext = createContext<Subscription | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  // status[userId] = whether that user is subscribed; missing = still loading.
  const [status, setStatus] = useState<Record<string, boolean>>({});
  const [devSkipped, setDevSkipped] = useState(false);

  // Asks Supabase whether this user has an unexpired, unrevoked App Store subscription.
  const load = useCallback(
    (id: string) =>
      Promise.resolve(supabase.rpc('has_active_subscription')).then(
        ({ data, error }) => setStatus((s) => ({ ...s, [id]: !error && data === true })),
        () => setStatus((s) => ({ ...s, [id]: false })),
      ),
    [],
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;
    let live = true;
    Promise.resolve(supabase.rpc('has_active_subscription')).then(
      ({ data, error }) => live && setStatus((s) => ({ ...s, [userId]: !error && data === true })),
      () => live && setStatus((s) => ({ ...s, [userId]: false })),
    );
    return () => {
      live = false;
    };
  }, [userId]);

  const value: Subscription = {
    ready: !isSupabaseConfigured || !userId || userId in status,
    // Everyone goes through the paywall; it only opens with a confirmed App Store subscription.
    active: devSkipped || (!!userId && status[userId] === true),
    refresh: async () => {
      if (userId) await load(userId);
    },
    verifyTransaction: async (transactionId) => {
      const { data, error } = await supabase.functions.invoke('verify-purchase', { body: { transactionId } });
      if (error) throw new Error(`Couldn’t confirm your purchase: ${error.message}`);
      const active = data?.active === true;
      if (userId) setStatus((s) => ({ ...s, [userId]: active }));
      return active;
    },
    skipForDev: __DEV__ && (!iapAvailable || !isSupabaseConfigured) ? () => setDevSkipped(true) : undefined,
  };

  return <SubscriptionContext value={value}>{children}</SubscriptionContext>;
}

export function useSubscription(): Subscription {
  const sub = use(SubscriptionContext);
  if (!sub) throw new Error('useSubscription must be used inside SubscriptionProvider');
  return sub;
}
