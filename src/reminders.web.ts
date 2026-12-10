// Web has no local scheduled notifications: the same API, as no-ops.
import type { Category } from './data/products';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';
export type TrackedProduct = { id: string; name: string; brand: string; category: Category; opened: string };

export const REMINDER_URL = '/products?view=tried';
export const remindersSupported = false;
export function configureNotifications() {}
export async function getReminderPermission(): Promise<ReminderPermission> {
  return 'denied';
}
export async function requestReminderPermission(): Promise<ReminderPermission> {
  return 'denied';
}
export async function syncExpiryReminders(_products: TrackedProduct[]) {}
export function reminderUrl(_response: unknown): string | null {
  return null;
}
export function useLastReminderResponse(): undefined {
  return undefined;
}
export const clearLastReminderResponse = async () => {};
