import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useApp } from '../../AppDataContext';
import { startRecord } from '../../recordFlow';
import { colors } from '../../theme';

export default function TabLayout() {
  const { profile } = useApp();
  // On iOS/Android the ➕ is drawn as a separate bubble on the right and acts as a button.
  const nativeBubble = Platform.OS !== 'web';
  // The web tab bar can't draw SF Symbols / Material icons, so it keeps its text labels.
  const iconsOnly = Platform.OS !== 'web';
  // Send people who haven't finished onboarding there.
  // (A <Redirect> rendered here stopped navigating on web with expo-router 58.1, leaving a blank screen.)
  // The app is free; Glam (AI try-on) is what the subscription unlocks.
  const gate = !profile?.email ? '/onboarding' : null;
  useEffect(() => {
    if (gate) router.replace(gate);
  }, [gate]);
  if (gate) return null;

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
