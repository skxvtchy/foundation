import { deviceId } from './deviceId';
import { isSupabaseConfigured, supabase } from './lib/supabase';

/** Turns any typed code into the canonical form: uppercase letters and digits only. */
export const normalizeCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const isValidCode = (code: string) => /^[A-Z0-9]{6,12}$/.test(code);

/**
 * A stable invite code for an email: up to 4 letters of the handle plus a
 * 4-character hash, e.g. "TEST7K2Q". Same email → same code on every device.
 */
export function referralCodeFor(email: string): string {
  const handle = email.split('@')[0].toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'BADD';
  let h = 2166136261;
  for (const ch of email.trim().toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
  let tail = '';
  for (let i = 0; i < 4; i++) {
    tail += alphabet[h % alphabet.length];
    h = Math.floor(h / alphabet.length);
  }
  return handle + tail;
}

/** Saves this user's code in Supabase so friends can redeem it. No-op without Supabase or a session. */
export async function registerMyCode(email: string) {
  if (!isSupabaseConfigured) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;
  await supabase.rpc('register_referral_code', { p_code: referralCodeFor(email), p_device: await deviceId() });
}

export type RedeemResult = 'ok' | 'unknown-code' | 'own-code' | 'already-redeemed' | 'same-phone' | 'offline';

/** Records that the signed-in user joined with `code`. */
export async function redeemCode(code: string): Promise<RedeemResult> {
  if (!isSupabaseConfigured) return 'offline';
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return 'offline';
  const { data, error } = await supabase.rpc('redeem_referral', { p_code: normalizeCode(code), p_device: await deviceId() });
  if (error) return 'offline';
  return data as RedeemResult;
}

/** How many people joined with this user's code (0 without Supabase). */
export async function myReferralCount(): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  const { data, error } = await supabase.rpc('my_referral_count');
  return error ? 0 : Number(data ?? 0);
}

/** Invites needed for the free face scan. */
export const INVITES_FOR_SCAN = 3;
export type InviteScan = 'locked' | 'available' | 'used';

/** Whether this user has earned (or used) the free face scan for inviting friends. */
export async function inviteScanStatus(): Promise<InviteScan> {
  if (!isSupabaseConfigured) return 'locked';
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return 'locked';
  const { data, error } = await supabase.rpc('invite_scan_status');
  return error ? 'locked' : (data as InviteScan);
}

/** Spends the free face scan. False if there wasn't one to spend. */
export async function spendInviteScan(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { data, error } = await supabase.rpc('use_invite_scan');
  return !error && data === true;
}
