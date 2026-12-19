import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';
import { Category } from './data/products';
import { addDays, fromKey } from './dates';
import { expiryInfo, warnDaysFor } from './expiry';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

export type TrackedProduct = { id: string; name: string; brand: string; category: Category; opened: string };

const CHANNEL = 'expiry';
const KIND = 'expiry';
const HOUR = 10; // remind at 10am local time
// iOS keeps at most 64 pending local notifications per app; leave headroom.
const MAX_SCHEDULED = 60;

/** Where tapping an expiry reminder takes you. */
export const REMINDER_URL = '/products?view=tried';

/** Call once at startup: show reminders even while the app is open, and set up the Android channel. */
export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Expiry reminders',
      description: 'A heads-up before your products expire',
      importance: AndroidImportance.HIGH,
    }).catch(() => {});
  }
}

function toPermission(s: Notifications.NotificationPermissionsStatus): ReminderPermission {
  if (s.granted || s.ios?.status === IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return s.canAskAgain ? 'undetermined' : 'denied';
}

export async function getReminderPermission(): Promise<ReminderPermission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

export async function requestReminderPermission(): Promise<ReminderPermission> {
  return toPermission(
    await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }),
  );
}

function at10am(key: string): Date {
  const d = fromKey(key);
  d.setHours(HOUR, 0, 0, 0);
  return d;
}

type Planned = { identifier: string; date: Date; title: string; body: string };

function plan(products: TrackedProduct[]): Planned[] {
  const now = Date.now();
  const out: Planned[] = [];
  for (const p of products) {
    const exp = expiryInfo(p.opened, p.category);
    const label = p.brand ? `${p.brand} ${p.name}` : p.name;
    const warnDays = warnDaysFor(p.category);
    out.push(
      {
        identifier: `${KIND}-${p.id}-soon`,
        date: at10am(addDays(exp.expires, -warnDays)),
        title: 'Expiring soon ⏳',
        body: `${label} expires in ${warnDays} days. Time to grab a replacement.`,
      },
      {
        identifier: `${KIND}-${p.id}-due`,
        date: at10am(exp.expires),
        title: 'Time to toss it 🗑️',
        body: `${label} has expired. Old products can irritate skin and eyes.`,
      },
    );
  }
  return out.filter((n) => n.date.getTime() > now).sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_SCHEDULED);
}

/**
 * Replace every scheduled expiry reminder with ones matching `products`.
 * Pass an empty list to clear them all (e.g. when reminders are turned off).
 */
export async function syncExpiryReminders(products: TrackedProduct[]) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((r) => r.content.data?.kind === KIND)
      .map((r) => Notifications.cancelScheduledNotificationAsync(r.identifier)),
  );
  for (const n of plan(products)) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.identifier,
      content: { title: n.title, body: n.body, data: { kind: KIND, url: REMINDER_URL } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.date, channelId: CHANNEL },
    });
  }
}

/** Reads the URL out of a tapped reminder, if it is one of ours. */
export function reminderUrl(response: Notifications.NotificationResponse | null | undefined): string | null {
  const data = response?.notification.request.content.data;
  // Expiry reminders, and the one-time free-scan offer.
  return (data?.kind === KIND || data?.kind === 'social-scan') && typeof data.url === 'string' ? data.url : null;
}

export const useLastReminderResponse = Notifications.useLastNotificationResponse;
export const clearLastReminderResponse = () => Notifications.clearLastNotificationResponseAsync().catch(() => {});

export const remindersSupported = true;
