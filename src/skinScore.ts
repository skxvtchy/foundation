import { addDays, today } from './dates';
import { JournalEntry } from './useAppData';

/** Days looked back over for one score. */
const WINDOW = 14;

/**
 * Skin score, 0–100, for the two weeks ending on `day`. It measures how well you're keeping up your
 * routine (the app doesn't grade skin from photos):
 * - 50 points for days you logged anything,
 * - 30 points for days with a skin photo,
 * - 20 points for your streak on that day (full marks at 7 days).
 */
export function skinScoreOn(day: string, logged: Set<string>, photos: Set<string>) {
  let loggedN = 0;
  let photoN = 0;
  for (let i = 0; i < WINDOW; i++) {
    const d = addDays(day, -i);
    if (logged.has(d)) loggedN++;
    if (photos.has(d)) photoN++;
  }
  let run = 0;
  for (let d = logged.has(day) ? day : addDays(day, -1); logged.has(d) && run < 7; d = addDays(d, -1)) run++;
  return Math.round((loggedN / WINDOW) * 50 + (photoN / WINDOW) * 30 + (run / 7) * 20);
}

/** Today's score, its daily history (oldest first) and the change since a week ago. */
export function skinScore(entries: JournalEntry[], days = 30) {
  const logged = new Set(entries.map((e) => e.date));
  const photos = new Set(entries.filter((e) => e.photoUri && !e.lookId).map((e) => e.date));
  const t = today();
  const series = Array.from({ length: days }, (_, i) => skinScoreOn(addDays(t, i - days + 1), logged, photos));
  const score = series[series.length - 1];
  return { score, series, change: score - series[series.length - 8] };
}
