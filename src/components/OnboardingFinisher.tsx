import { router } from 'expo-router';
import { useEffect } from 'react';
import { useApp } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { useCompleteOnboarding } from '../completeOnboarding';

/**
 * Onboarding ends by creating the account. Its answers were saved on the phone at the account step;
 * as soon as the new account signs in, this saves them as the profile, sends them to Supabase and
 * opens the paywall (then their glow-up), wherever the sign-in left the app.
 */
export function OnboardingFinisher() {
  const { pendingOnboarding, setPendingOnboarding } = useApp();
  const { session } = useAuth();
  const complete = useCompleteOnboarding();
  const email = session?.user.email;
  useEffect(() => {
    if (!pendingOnboarding || !email) return;
    setPendingOnboarding(null);
    complete({ ...pendingOnboarding.profile, email: email.trim().toLowerCase() }, {
      remindersOn: pendingOnboarding.remindersOn,
      signedIn: true,
    });
    router.replace('/paywall?next=glow-up');
  }, [pendingOnboarding, email, setPendingOnboarding, complete]);
  return null;
}
