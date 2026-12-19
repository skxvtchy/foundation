import { router } from 'expo-router';
import { scheduleSocialScanOfferOnce } from '../socialScan';
import { useEffect, useMemo } from 'react';
import { useApp } from '../AppDataContext';
import { useSubscription } from '../SubscriptionContext';
import { findProduct } from '../data/products';
import {
  TrackedProduct, clearLastReminderResponse, configureNotifications, reminderUrl, syncExpiryReminders,
  useLastReminderResponse,
} from '../reminders';

configureNotifications();

/** Keeps scheduled expiry reminders in step with the stash, and opens the app where a tapped reminder points. */
export function ReminderSync() {
  const { loaded, opened, customProducts, remindersOn } = useApp();
  // Expiry tracking is a Premium feature: without it, nothing is scheduled (and old reminders are cleared).
  const { active } = useSubscription();

  const tracked = useMemo<TrackedProduct[]>(
    () =>
      Object.entries(opened).flatMap(([id, date]) => {
        const p = findProduct(id, customProducts);
        return p ? [{ id, name: p.name, brand: p.brand, category: p.category, opened: date }] : [];
      }),
    [opened, customProducts],
  );

  useEffect(() => {
    if (!loaded) return;
    syncExpiryReminders(remindersOn && active ? tracked : []).catch(() => {});
  }, [loaded, remindersOn, active, tracked]);

  // The free-scan offer (follow 5, like or comment on 5): announced once, only to people without Premium.
  useEffect(() => {
    if (loaded && !active) void scheduleSocialScanOfferOnce();
  }, [loaded, active]);

  const response = useLastReminderResponse();
  useEffect(() => {
    const url = reminderUrl(response);
    if (!loaded || !url) return;
    router.navigate(url);
    clearLastReminderResponse();
  }, [loaded, response]);

  return null;
}
