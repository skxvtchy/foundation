import { useCallback } from 'react';
import { useApp } from './AppDataContext';
import { claimUsernameLater } from './components/UsernameSync';
import { Profile } from './data/products';
import { saveOnboarding } from './onboardingSync';
import { redeemCode, registerMyCode } from './referral';
import { useSocial } from './SocialContext';

/**
 * Finishes onboarding: saves the profile on this phone first, then sends it to Supabase (best effort).
 * `previousReferral` is the code already redeemed, so editing doesn't redeem it twice.
 */
export function useCompleteOnboarding() {
  const { setProfile, setRemindersOn } = useApp();
  const social = useSocial();
  return useCallback(
    (p: Profile, opts: { remindersOn: boolean; signedIn: boolean; previousReferral?: string }) => {
      setProfile(p);
      if (opts.remindersOn) setRemindersOn(true);
      // Claim the chosen username on the public profile (it was checked as you typed).
      // A brand-new account's profile may not have loaded yet, so UsernameSync claims it then.
      if (p.username && p.username !== social.me?.username) {
        if (social.me) social.updateMe({ username: p.username }).catch(() => {});
        else claimUsernameLater(p.username);
      }
      // Saves this user's invite code and credits whoever invited them (needs Supabase).
      void registerMyCode(p.email);
      // Remember on the server that this account has onboarded, so other phones skip it.
      if (opts.signedIn) void saveOnboarding(p);
      if (p.referredBy && p.referredBy !== opts.previousReferral) void redeemCode(p.referredBy);
    },
    [setProfile, setRemindersOn, social],
  );
}
