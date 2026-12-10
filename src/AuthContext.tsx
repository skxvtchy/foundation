import type { Session } from '@supabase/supabase-js';
import { createContext, ReactNode, use, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from './lib/supabase';

type Auth = {
  session: Session | null;
  /** True once the stored session (if any) has been restored. */
  ready: boolean;
  /** Sends a 6-digit sign-in code to the email (delivered through Supabase SMTP → Resend). */
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    // Fires INITIAL_SESSION first with the restored session, then on every change.
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const auth: Auth = {
    session,
    ready,
    sendCode: async (email) => {
      if (!isSupabaseConfigured) throw new Error('Sign-in isn’t set up yet. Add your Supabase keys to .env.');
      const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) throw error;
    },
    verifyCode: async (email, code) => {
      const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) throw error;
    },
    signOut: async () => {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
  };

  return <AuthContext value={auth}>{children}</AuthContext>;
}

export function useAuth(): Auth {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
