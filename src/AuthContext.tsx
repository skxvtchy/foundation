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
  /** Creates the account and emails a 6-digit code. Returns true if a code must be entered first. */
  signUp: (email: string, password: string) => Promise<boolean>;
  /** Checks the code from the sign-up email; signs the user in on success. */
  verifySignUp: (email: string, code: string) => Promise<void>;
  resendSignUpCode: (email: string) => Promise<void>;
  logIn: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  /** Returns false if the user cancelled. */
  logInWithGoogle: () => Promise<boolean>;
  logInWithApple: () => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Permanently deletes the account on the server, then signs out. */
  deleteAccount: () => Promise<void>;
};

/** Thrown by logIn when the account exists but the email hasn't been confirmed yet. */
export class EmailNotConfirmedError extends Error {}

const AuthContext = createContext<Auth | null>(null);

function requireConfig() {
  if (!isSupabaseConfigured) throw new Error('Sign-in isn’t set up yet. Add your Supabase keys to .env.local.');
}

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
    signUp: async (email, password) => {
      requireConfig();
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      // With "Confirm email" on, Supabase returns no session until the code is verified.
      // An already-registered email comes back with no identities (Supabase hides that it exists).
      if (data.user && data.user.identities?.length === 0) {
        throw new Error('An account with this email already exists. Log in instead.');
      }
      return !data.session;
    },
    verifySignUp: async (email, code) => {
      const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) throw error;
    },
    resendSignUpCode: async (email) => {
      const { error } = await supabase.auth.resend({ type: 'signup', email });
      if (error) throw error;
    },
    logIn: async (email, password) => {
      requireConfig();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error?.code === 'email_not_confirmed') throw new EmailNotConfirmedError(error.message);
      if (error?.code === 'invalid_credentials') throw new Error('Wrong email or password.');
      if (error) throw error;
    },
    sendPasswordReset: async (email) => {
      requireConfig();
      const { error } = await supabase.auth.resetPasswordForEmail(email);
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
