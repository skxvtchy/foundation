import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useApp } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { createRunner, LocalData, pull, push } from '../appDataSync';
import { applyGlamSync, useGlamHistory } from '../glamHistory';
import { isSupabaseConfigured } from '../lib/supabase';
import { restorePhotos } from '../photoBackup';

/**
 * Backs up the journal (with its photos and face scans), opened dates, custom products and Glam
 * history to your account, so they come back on a new phone or after a reinstall. Each launch, once
 * signed in, it first brings down what the server has (and any photos this phone is missing); after
 * that every change is saved a moment later. Offline changes wait and go up when a sync gets through.
 * Dev "skip" accounts have no session, so their data simply stays on the phone.
 * Ratings and the ranking sync separately (RatingSync); the profile through onboardingSync.
 */
export function AppDataSync() {
  const { loaded, entries, opened, customProducts, applySync } = useApp();
  const { items: glam } = useGlamHistory();
  const { session } = useAuth();
  const userId = isSupabaseConfigured ? session?.user.id : undefined;
  const [pulledFor, setPulledFor] = useState<string | null>(null);
  const ready = loaded && glam !== null;

  // The runners read the newest data when they run, not when they were scheduled.
  const latest = useRef<LocalData>({ entries, opened, customProducts, glam: glam ?? [] });
  useEffect(() => {
    latest.current = { entries, opened, customProducts, glam: glam ?? [] };
  }, [entries, opened, customProducts, glam]);
  const applyRef = useRef(applySync);
  useEffect(() => {
    applyRef.current = applySync;
  }, [applySync]);

  // First, per account and launch: take in what the server has. Retries until it gets through.
  useEffect(() => {
    if (!ready || !userId || pulledFor === userId) return;
    let live = true;
    const runner = createRunner(async () => {
      const r = await pull(userId, latest.current);
      if (!live) return;
      // Glam first and awaited: pushing before the phone holds the server's generations would delete them.
      await applyGlamSync(r.glam.put, r.glam.del);
      if (!live) return;
      applyRef.current(r.patch);
      setPulledFor(userId);
      restorePhotos(userId, r.photos).catch(() => {});
    }, 'pull');
    void runner.kick();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void runner.kick());
    return () => {
      live = false;
      runner.stop();
      sub.remove();
    };
  }, [ready, userId, pulledFor]);

  // Then save changes. One runner per account keeps pushes in order and retries failures.
  const pusher = useRef<ReturnType<typeof createRunner> | null>(null);
  useEffect(() => {
    if (!userId || pulledFor !== userId) return;
    const runner = createRunner(() => push(userId, latest.current), 'push');
    pusher.current = runner;
    void runner.kick();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void runner.kick());
    return () => {
      runner.stop();
      sub.remove();
      pusher.current = null;
    };
  }, [userId, pulledFor]);

  useEffect(() => {
    if (!pusher.current) return;
    const t = setTimeout(() => void pusher.current?.kick(), 1500);
    return () => clearTimeout(t);
  }, [entries, opened, customProducts, glam]);

  return null;
}
