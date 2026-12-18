import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useApp } from '../../AppDataContext';
import { useAuth } from '../../AuthContext';
import { fetchOnboardedProfile, saveOnboarding } from '../../onboardingSync';
import { startRecord } from '../../recordFlow';
import { useTheme } from '../../theme';

export default function TabLayout() {
  const { colors } = useTheme();
  const { profile, setProfile } = useApp();
  const { session } = useAuth();
  // On iOS/Android the ➕ is drawn as a separate bubble on the right and acts as a button.
  const nativeBubble = Platform.OS !== 'web';
  // The web tab bar can't draw SF Symbols / Material icons, so it keeps its text labels.
  const iconsOnly = Platform.OS !== 'web';
  // Send people who haven't finished onboarding there.
  // (A <Redirect> rendered here stopped navigating on web with expo-router 58.1, leaving a blank screen.)
  // The app is free; Glam (AI try-on) is what the subscription unlocks.
  // Before sending a signed-in account there, check the server: if it already onboarded (on another
  // phone, or before reinstalling), restore its answers instead of asking again.
  const email = session?.user.email;
  const needsProfile = !profile?.email;
  const [checked, setChecked] = useState<string | null>(null);
  const checking = needsProfile && !!email && checked !== email;
  useEffect(() => {
    if (!needsProfile || !email || checked === email) return;
    let live = true;
    fetchOnboardedProfile(email)
      .then((restored) => {
        if (live && restored) setProfile(restored);
      })
      .catch(() => {}) // Offline: fall through to onboarding, which will save over it.
      .finally(() => {
        if (live) setChecked(email);
      });
    return () => {
      live = false;
    };
  }, [needsProfile, email, checked, setProfile]);
  // Accounts that onboarded before the server kept track: record it once per launch (also keeps
  // answers edited in Settings in step).
  const synced = useRef<string | null>(null);
  useEffect(() => {
    if (!profile?.email || !email || synced.current === email) return;
    synced.current = email;
    void saveOnboarding(profile);
  }, [profile, email]);
  const gate = needsProfile && !checking ? '/onboarding' : null;
  useEffect(() => {
    if (gate) router.replace(gate);
  }, [gate]);
  if (needsProfile) return null;

  // Icon-only tabs: hidden labels are still read out by VoiceOver / TalkBack.
  return (
    <>
      <NativeTabs tintColor={colors.rose} iconColor={colors.muted} minimizeBehavior="never" labelVisibilityMode="unlabeled">
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label hidden={iconsOnly}>Explore</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'safari', selected: 'safari.fill' }} md="explore" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="tryon">
          <NativeTabs.Trigger.Label hidden={iconsOnly}>Glam</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="wand.and.stars" md="auto_awesome" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="products">
          <NativeTabs.Trigger.Label hidden={iconsOnly}>Products</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'bag', selected: 'bag.fill' }} md="shopping_bag" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="you">
          <NativeTabs.Trigger.Label hidden={iconsOnly}>You</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" />
        </NativeTabs.Trigger>
        {/*
          The ➕ bubble on the right: opens the camera / photo library, then the log screen, then posting.
          On iOS 26.1+ the "search" role is the only tab Apple draws apart from the others (iOS 27+ also
          gives a `prominent` tab its own surface). It's disabled so it never becomes the selected tab.
          Web has no `disabled`, so there it opens a small Record screen with the same two choices.
        */}
        <NativeTabs.Trigger
          name="record"
          role={nativeBubble ? 'search' : undefined}
          prominent={nativeBubble}
          disabled={nativeBubble}
          listeners={nativeBubble ? { tabPress: startRecord } : undefined}
        >
          <NativeTabs.Trigger.Label hidden={iconsOnly}>Record</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="plus" md="add" />
        </NativeTabs.Trigger>
      </NativeTabs>
    </>
  );
}
