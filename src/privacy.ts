import { isSupabaseConfigured, supabase } from './lib/supabase';

/** What you keep to yourself. Off (shared) by default. */
export type Privacy = { hide_skincare: boolean; hide_makeup: boolean; hide_ratings: boolean };
export const SHARED: Privacy = { hide_skincare: false, hide_makeup: false, hide_ratings: false };

// Read on its own (not with the main profile fields) so sign-in never depends on these columns.
export async function loadPrivacy(profileId: string): Promise<Privacy> {
  if (!isSupabaseConfigured) return SHARED;
  const { data, error } = await supabase.from('profiles').select('hide_skincare, hide_makeup, hide_ratings').eq('id', profileId).maybeSingle();
  return error || !data ? SHARED : (data as Privacy);
}

export async function savePrivacy(profileId: string, p: Privacy) {
  const { error } = await supabase.from('profiles').update(p).eq('id', profileId);
  if (error) throw new Error(`Couldn’t save your privacy: ${error.message}`);
}
