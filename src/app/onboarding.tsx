import { router } from 'expo-router';
import { useState } from 'react';
import { useApp } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { Screen } from '../components/Screen';
import { claimUsernameLater } from '../components/UsernameSync';
import { saveOnboarding } from '../onboardingSync';
import { redeemCode, registerMyCode } from '../referral';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { useSocial } from '../SocialContext';

export default function OnboardingRoute() {
  const { profile, setProfile, setRemindersOn } = useApp();
  const { session, devSkipped } = useAuth();
  const social = useSocial();
  const signedIn = !!session || devSkipped;
  // Editing an existing profile (opened from Profile) vs. first-run onboarding.
  // Signed out it's always first run, even if this phone still has someone's old answers.
  const [editing] = useState(() => signedIn && !!profile?.email);
  const [initialReferral] = useState(() => profile?.referredBy);
  return (
    <Screen>
      <OnboardingScreen
        initial={editing ? profile : null}
        defaultEmail={session?.user.email}
        signedIn={signedIn}
        // Signed out, the first step's ✕ goes back to the welcome screen.
        onCancel={editing || !signedIn ? () => router.back() : undefined}
        onDone={({ profile: p, remindersOn }) => {
          setProfile(p);
          if (remindersOn) setRemindersOn(true);
          // Claim the chosen username on the public profile (best effort; it was checked as you typed).
          // A brand-new account's profile may not have loaded yet, so UsernameSync claims it then.
          if (p.username && p.username !== social.me?.username) {
            if (social.me) social.updateMe({ username: p.username }).catch(() => {});
            else claimUsernameLater(p.username);
          }
          // Best effort: saves this user's invite code and credits whoever invited them (needs Supabase).
          void registerMyCode(p.email);
          // Remember on the server that this account has onboarded, so other phones skip it.
          if (session) void saveOnboarding(p);
          if (p.referredBy && p.referredBy !== initialReferral) void redeemCode(p.referredBy);
          if (editing) router.back();
          else router.replace('/paywall');
        }}
      />
    </Screen>
  );
}
