import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useApp } from '../../AppDataContext';
import { MoreMenu } from '../../components/MoreMenu';
import { useSubscription } from '../../SubscriptionContext';
import { colors } from '../../theme';

export default function TabLayout() {
  const { profile } = useApp();
  const { active } = useSubscription();
  const [menuOpen, setMenuOpen] = useState(false);
  // On iOS/Android the More bubble is inert and opens a menu; web has no `disabled`, so it opens the More screen.
  const menuTab = Platform.OS !== 'web';
  // The web tab bar can't draw SF Symbols / Material icons, so it keeps its text labels.
  const iconsOnly = Platform.OS !== 'web';
  // Send people who haven't finished onboarding or subscribed to those screens.
  // (A <Redirect> rendered here stopped navigating on web with expo-router 58.1, leaving a blank screen.)
  const gate = !profile?.email ? '/onboarding' : !active ? '/paywall' : null;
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
        <NativeTabs.Trigger name="journal">
          <NativeTabs.Trigger.Label hidden={iconsOnly}>History</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'record.circle', selected: 'record.circle.fill' }} md="radio_button_checked" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="products">
          <NativeTabs.Trigger.Label hidden={iconsOnly}>Kit</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'bag', selected: 'bag.fill' }} md="shopping_bag" />
        </NativeTabs.Trigger>
        {/*
          The separate bubble on the right, drawn by iOS itself:
          - iOS 26.1+: the "search" role is the only tab Apple places apart from the others.
          - iOS 27+: `prominent` gives it its own surface.
          It never gets selected (disabled), so iOS's search field never activates; the tap opens our menu.
        */}
        <NativeTabs.Trigger
          name="more"
          role={menuTab ? 'search' : undefined}
          prominent={menuTab}
          disabled={menuTab}
          listeners={menuTab ? { tabPress: () => setMenuOpen(true) } : undefined}
        >
          <NativeTabs.Trigger.Label hidden={iconsOnly}>More</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="ellipsis" md="more_horiz" />
        </NativeTabs.Trigger>
      </NativeTabs>
      <MoreMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
