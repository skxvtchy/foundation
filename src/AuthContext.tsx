import type { Session } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { makeRedirectUri } from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { createContext, ReactNode, use, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from './lib/supabase';

WebBrowser.maybeCompleteAuthSession(); // web: finishes the OAuth popup

type Auth = {
  session: Session | null;
  /** True once the stored session (if any) has been restored. */
  ready: boolean;
  /**
   * Emails a 6-digit code. `createAccount` true (sign up) makes the account if it's new;
   * false (sign in) only works for existing accounts.
   */
  sendCode: (email: string, createAccount: boolean) => Promise<void>;
  /** Checks the emailed code; signs the user in on success. */
  verifyCode: (email: string, code: string) => Promise<void>;
  /** Returns false if the user cancelled. */
  logInWithGoogle: () => Promise<boolean>;
  logInWithApple: () => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Permanently deletes the account on the server, then signs out. */
  deleteAccount: () => Promise<void>;
  /** Development builds only: lets you past the sign-in screen without an account. */
  skipForDev?: () => void;
  devSkipped: boolean;
};

const AuthContext = createContext<Auth | null>(null);

/**
 * App Review's demo account. Apple's reviewers can't read an emailed code, so for this one
 * email no code is sent: the 6-digit "code" they type is the account's password, set in
 * Supabase (Authentication → Users) and given to Apple in App Review Information.
 * Knowing the email alone gets nobody in. Every other email works as normal.
 */
const REVIEW_EMAIL = 'review@baddies.studio';
const isReviewEmail = (email: string) => email.trim().toLowerCase() === REVIEW_EMAIL;

function requireConfig() {
  if (!isSupabaseConfigured) throw new Error('Sign-in isn’t set up yet. Add your Supabase keys to .env.local.');
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!isSupabaseConfigured);
  const [devSkipped, setDevSkipped] = useState(false);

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
    devSkipped,
    skipForDev: __DEV__ ? () => setDevSkipped(true) : undefined,
    sendCode: async (email, createAccount) => {
      requireConfig();
      if (isReviewEmail(email)) return; // no email: the code is the demo account's password
      const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: createAccount } });
      // Sign-in with an email that has no account: Supabase refuses to create one.
      if (error && !createAccount && (error.code === 'otp_disabled' || /signups not allowed/i.test(error.message))) {
        throw new Error('There’s no account with this email yet. Go back and create one.');
      }
      if (error) throw error;
    },
    verifyCode: async (email, code) => {
      if (isReviewEmail(email)) {
        const { error } = await supabase.auth.signInWithPassword({ email: REVIEW_EMAIL, password: code });
        if (error) throw new Error('That code is wrong. Check it and try again.');
        return;
      }
      const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error?.code === 'otp_expired') throw new Error('That code is wrong or has expired. Check it, or send a new one.');
      if (error) throw error;
    },
    logInWithGoogle: async () => {
      requireConfig();
      const redirectTo = makeRedirectUri({ path: 'auth-callback' });
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error) throw error;
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return false;
      const params = new URL(result.url).searchParams;
      const oauthError = params.get('error_description') ?? params.get('error');
      if (oauthError) throw new Error(oauthError);
      const code = params.get('code');
      if (!code) throw new Error('Google sign-in didn’t return a code. Try again.');
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
      return true;
    },
    logInWithApple: async () => {
      requireConfig();
      // Apple gets the SHA-256 of the nonce; Supabase gets the raw nonce and checks they match.
      const rawNonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      let credential: AppleAuthentication.AppleAuthenticationCredential;
      try {
        credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
          nonce: hashedNonce,
        });
      } catch (e) {
        if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return false;
        throw e;
      }
      if (!credential.identityToken) throw new Error('Apple didn’t return an identity token. Try again.');
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
        nonce: rawNonce,
      });
      if (error) throw error;
      // Apple only shares the name on the very first sign-in, so save it now.
      const fullName = credential.fullName && AppleAuthentication.formatFullName(credential.fullName);
      if (fullName) await supabase.auth.updateUser({ data: { full_name: fullName } });
      return true;
    },
    signOut: async () => {
      setDevSkipped(false);
      if (!isSupabaseConfigured) return;
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
    deleteAccount: async () => {
      requireConfig();
      const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
      if (error) throw new Error(`Couldn’t delete your account: ${error.message}`);
      await supabase.auth.signOut({ scope: 'local' });
    },
  };

  return <AuthContext value={auth}>{children}</AuthContext>;
}

export function useAuth(): Auth {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
