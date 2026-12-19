import { Profile } from './data/products';
import { isSupabaseConfigured, supabase } from './lib/supabase';

/**
 * Onboarding answers kept on the server (the `onboarding` table) so a new phone knows this account
 * has onboarded before and can restore them. Photos (local files) stay on the phone.
 */
const SYNCED = [
  'firstName', 'gender', 'birthDate', 'aiPhotoConsent', 'skill', 'skinType', 'undertone', 'concerns', 'coverage', 'budget', 'goals', 'frequency',
  'heardFrom', 'triedOtherApps', 'termsAcceptedAt', 'referredBy', 'username',
] as const satisfies readonly (keyof Profile)[];

type Answers = Partial<Pick<Profile, (typeof SYNCED)[number]>>;

/** Saves the answers once onboarding is finished (best effort). */
export async function saveOnboarding(profile: Profile): Promise<void> {
  if (!isSupabaseConfigured) return;
  const answers: Answers = {};
  for (const k of SYNCED) if (profile[k] !== undefined) (answers as Record<string, unknown>)[k] = profile[k];
  const { error } = await supabase.rpc('save_onboarding', { p_answers: answers });
  if (error) console.warn('Couldn’t save onboarding:', error.message);
}

/**
 * The signed-in account's onboarding from the server, as a local profile, or null if this account
 * has never finished onboarding. Throws when the server can't be reached, so callers can tell
 * "not onboarded" apart from "offline".
 */
export async function fetchOnboardedProfile(email: string): Promise<Profile | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.from('onboarding').select('answers').maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const a = (data.answers ?? {}) as Answers;
  // Older or partial rows still restore: fall back to the onboarding defaults.
  return {
    skill: 'some',
    skinType: 'normal',
    undertone: 'neutral',
    concerns: [],
    coverage: 'medium',
    budget: 2,
    ...a,
    email,
  };
}
