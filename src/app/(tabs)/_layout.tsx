import { Redirect } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useApp } from '../../AppDataContext';
import { useSubscription } from '../../SubscriptionContext';
import { colors } from '../../theme';

export default function TabLayout() {
  const { profile } = useApp();
  const { active } = useSubscription();
  if (!profile?.email) return <Redirect href="/onboarding" />;
  if (!active) return <Redirect href="/paywall" />;

  return (
    <NativeTabs
      tintColor={colors.rose}
      iconColor={colors.muted}
      minimizeBehavior="never"
      labelStyle={{ fontWeight: '600', fontSize: 11 }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Explore</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'safari', selected: 'safari.fill' }}
          md="explore"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tryon">
        <NativeTabs.Trigger.Label>Glam</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="wand.and.stars" md="auto_awesome" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="journal">
        <NativeTabs.Trigger.Label>Diary</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf="calendar"
          md="calendar_month"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="products">
        <NativeTabs.Trigger.Label>Kit</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'bag', selected: 'bag.fill' }}
          md="shopping_bag"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>You</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          md="account_circle"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
