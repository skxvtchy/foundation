import type { SymbolViewProps } from 'expo-symbols';
import { addDays, fromKey, toKey, today } from './dates';
import { JournalEntry, Rating, productUsage } from './useAppData';

/** Days (YYYY-MM-DD) that have any journal entry. */
export function loggedDays(entries: Pick<JournalEntry, 'date'>[]) {
  return new Set(entries.map((e) => e.date));
}

/** Days that have a real (non-AI) photo. */
export function photoDays(entries: JournalEntry[]) {
  return new Set(entries.filter((e) => e.photoUri && !e.lookId).map((e) => e.date));
}

/** Consecutive photo days ending today (or yesterday if today isn't done yet). */
export function currentStreak(entries: JournalEntry[]) {
  const days = photoDays(entries);
  let key = days.has(today()) ? today() : addDays(today(), -1);
  let n = 0;
  while (days.has(key)) {
    n++;
    key = addDays(key, -1);
  }
  return n;
}

export function longestStreak(entries: JournalEntry[]) {
  const days = [...photoDays(entries)].sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Sunday that starts the week containing `key`. */
export function weekStart(key: string) {
  const d = fromKey(key);
  d.setDate(d.getDate() - d.getDay());
  return toKey(d);
}

/** Days logged in a row up to today. Today only counts once it's logged, but doesn't break the streak before then. */
export function loggedStreak(entries: JournalEntry[]) {
  const days = loggedDays(entries);
  let n = 0;
  for (let d = days.has(today()) ? today() : addDays(today(), -1); days.has(d); d = addDays(d, -1)) n++;
  return n;
}

/** Weeks in a row with something logged, ending this week (or last week if this one is still empty). */
export function weekStreak(dates: string[]) {
  const weeks = new Set(dates.map(weekStart));
  let key = weekStart(today());
  if (!weeks.has(key)) key = addDays(key, -7);
  let n = 0;
  while (weeks.has(key)) {
    n++;
    key = addDays(key, -7);
  }
  return n;
}

/** Logged days per week for the last `n` weeks, oldest first. */
export function weeklyLogged(entries: Pick<JournalEntry, 'date'>[], n = 12) {
  const days = loggedDays(entries);
  const thisWeek = weekStart(today());
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(thisWeek, -7 * (n - 1 - i));
    let count = 0;
    for (let d = 0; d < 7; d++) if (days.has(addDays(start, d))) count++;
    return { start, count };
  });
}

/** Summary for the 7 days of a given week. */
export function weekSummary(entries: JournalEntry[], start: string) {
  const end = addDays(start, 6);
  const inWeek = entries.filter((e) => e.date >= start && e.date <= end);
  return {
    days: new Set(inWeek.map((e) => e.date)).size,
    photos: new Set(inWeek.filter((e) => e.photoUri && !e.lookId).map((e) => e.date)).size,
    looks: inWeek.filter((e) => e.lookId).length,
    products: Object.keys(productUsage(inWeek)).length,
  };
}

/** The last 28 days, oldest first, with whether each was logged / photographed. */
export function last28(entries: JournalEntry[]) {
  const logged = loggedDays(entries);
  const photos = photoDays(entries);
  return Array.from({ length: 28 }, (_, i) => {
    const key = addDays(today(), i - 27);
    return { key, logged: logged.has(key), photo: photos.has(key) };
  });
}

export type Trophy = { id: string; icon: SymbolViewProps['name']; title: string; detail: string; earned: boolean };

export function trophies(entries: JournalEntry[], ratings: Record<string, Rating>): Trophy[] {
  const photos = photoDays(entries).size;
  const best = longestStreak(entries);
  const tried = new Set([...Object.keys(productUsage(entries)), ...Object.keys(ratings)]).size;
  const looks = new Set(entries.filter((e) => e.lookId).map((e) => e.lookId)).size;
  const loved = Object.values(ratings).filter((r) => r >= 4).length;
  return [
    { id: 'first', icon: { ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }, title: 'First photo', detail: 'Take your first skincare history photo', earned: photos >= 1 },
    { id: 'week', icon: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }, title: '7-day streak', detail: 'A photo every day for a week', earned: best >= 7 },
    { id: 'month', icon: { ios: 'crown.fill', android: 'workspace_premium', web: 'workspace_premium' }, title: '30-day streak', detail: 'A full month of photos', earned: best >= 30 },
    { id: 'tried10', icon: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' }, title: 'Product explorer', detail: 'Try 10 products', earned: tried >= 10 },
    { id: 'looks3', icon: { ios: 'wand.and.stars', android: 'auto_fix_high', web: 'auto_fix_high' }, title: 'Shapeshifter', detail: 'Try on 3 different looks', earned: looks >= 3 },
    { id: 'loved5', icon: { ios: 'heart.fill', android: 'favorite', web: 'favorite' }, title: 'Holy grails', detail: 'Love 5 products', earned: loved >= 5 },
  ];
}
