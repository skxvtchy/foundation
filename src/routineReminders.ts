import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

/** The daily and weekly nudges on the Reminders page (expiry reminders live in reminders.ts). */
export type RoutineReminderId = 'morning' | 'night' | 'weekly';

export type RoutineReminder = {
  id: RoutineReminderId;
  on: boolean;
  hour: number;
  minute: number;
  /** Weekly only: 1 = Sunday … 7 = Saturday (expo-notifications' numbering). */
  weekday?: number;
};

export const ROUTINE_DEFAULTS: Record<RoutineReminderId, RoutineReminder> = {
  morning: { id: 'morning', on: false, hour: 7, minute: 30 },
  night: { id: 'night', on: false, hour: 22, minute: 0 },
  weekly: { id: 'weekly', on: false, hour: 9, minute: 0, weekday: 1 },
};

const COPY: Record<RoutineReminderId, { title: string; body: string }> = {
  morning: { title: 'Morning routine', body: 'A few minutes for your skin. Log it when you’re done.' },
  night: { title: 'Night routine', body: 'Cleanse, treat, moisturise. Then tick it off.' },
  weekly: { title: 'Weekly photo', body: 'Same light, same angle. Snap this week’s skin photo.' },
};

const STORAGE_KEY = 'baddies.routineReminders';
const KIND = 'routine';
const CHANNEL = 'routine';

export const routineRemindersSupported = Platform.OS !== 'web';

export async function loadRoutineReminders(): Promise<Record<RoutineReminderId, RoutineReminder>> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<Record<RoutineReminderId, RoutineReminder>>) : {};
    return {
      morning: { ...ROUTINE_DEFAULTS.morning, ...saved.morning },
      night: { ...ROUTINE_DEFAULTS.night, ...saved.night },
      weekly: { ...ROUTINE_DEFAULTS.weekly, ...saved.weekly },
    };
  } catch {
    return { ...ROUTINE_DEFAULTS };
  }
}

/** Saves the settings and replaces the scheduled routine notifications to match. */
export async function saveRoutineReminders(all: Record<RoutineReminderId, RoutineReminder>) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  if (!routineRemindersSupported) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Routine reminders',
      description: 'Your morning, night and weekly photo nudges',
      importance: AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((r) => r.content.data?.kind === KIND)
      .map((r) => Notifications.cancelScheduledNotificationAsync(r.identifier)),
  );
  for (const r of Object.values(all)) {
    if (!r.on) continue;
    const content = { ...COPY[r.id], data: { kind: KIND, url: r.id === 'weekly' ? '/history' : '/' } };
    const trigger: Notifications.NotificationTriggerInput =
      r.id === 'weekly'
        ? { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: r.weekday ?? 1, hour: r.hour, minute: r.minute, channelId: CHANNEL }
        : { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: r.hour, minute: r.minute, channelId: CHANNEL };
    await Notifications.scheduleNotificationAsync({ identifier: `${KIND}-${r.id}`, content, trigger });
  }
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "7:30 am", or "Sun, 9:00 am" for the weekly one. */
export function reminderTime(r: RoutineReminder) {
  const h = r.hour % 12 || 12;
  const time = `${h}:${String(r.minute).padStart(2, '0')} ${r.hour < 12 ? 'am' : 'pm'}`;
  return r.weekday ? `${DAYS[r.weekday - 1]}, ${time}` : time;
}
