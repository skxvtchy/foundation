import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { isSupabaseConfigured, supabase } from './lib/supabase';

/** This build's marketing version (app.json "version"), e.g. "1.0.0". */
export const appVersion = Constants.expoConfig?.version ?? '0.0.0';

/** Compares "1.10.0" with "1.9.2" number by number: negative when a < b, 0 when equal. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export type UpdateStatus =
  | { kind: 'none' }
  /** Below min_version: the app is blocked until they update. */
  | { kind: 'required'; latest: string; storeUrl: string | null; message: string | null }
  /** Below latest_version: a prompt they can dismiss. */
  | { kind: 'available'; latest: string; storeUrl: string | null; message: string | null };

type Row = { min_version: string; latest_version: string; store_url: string | null; message: string | null };

/** Reads this platform's row from `app_config`. Offline or not set up: no prompt, never blocks. */
export async function checkForUpdate(): Promise<UpdateStatus> {
  if (!isSupabaseConfigured || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return { kind: 'none' };
  const { data, error } = await supabase
    .from('app_config')
    .select('min_version, latest_version, store_url, message')
    .eq('platform', Platform.OS)
    .maybeSingle<Row>();
  if (error || !data) return { kind: 'none' };
  const info = { latest: data.latest_version, storeUrl: data.store_url, message: data.message };
  if (compareVersions(appVersion, data.min_version) < 0) {
    // Required but latest is set lower by mistake: still name a version they can get.
    const latest = compareVersions(data.latest_version, data.min_version) < 0 ? data.min_version : data.latest_version;
    return { kind: 'required', ...info, latest };
  }
  if (compareVersions(appVersion, data.latest_version) < 0) return { kind: 'available', ...info };
  return { kind: 'none' };
}
