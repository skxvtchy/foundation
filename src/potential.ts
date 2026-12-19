import AsyncStorage from '@react-native-async-storage/async-storage';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { Alert } from 'react-native';
import { supabase } from './lib/supabase';

/** What's scored, in order. Keep in step with FEATURES in supabase/functions/potential. */
export const FEATURE_LABEL = {
  sensitivity: 'Sensitivity',
  acne: 'Acne tendency',
  pores: 'Pore visibility',
  texture: 'Texture',
  redness: 'Redness',
  pigmentation: 'Pigmentation',
  firmness: 'Firmness',
  fine_lines: 'Fine lines',
  radiance: 'Radiance',
  blackheads: 'Blackheads',
  under_eyes: 'Under-eyes',
  barrier: 'Barrier health',
  clarity: 'Clarity',
  sun_damage: 'Sun damage',
  hydration: 'Hydration',
  eyebrows: 'Eyebrows',
  eyelashes: 'Eyelashes',
  lips: 'Lips',
} as const;
export type FeatureKey = keyof typeof FEATURE_LABEL;
/** Shown under their own heading, after the skin scores. */
export const FACE_FEATURES: FeatureKey[] = ['eyebrows', 'eyelashes', 'lips'];

/** score is 0 to 100; 100 means nothing to improve. */
export type FeatureScore = { key: FeatureKey; score: number; status: string; comment: string };
export type PotentialResult = {
  /** How close you are to your natural potential: the average of every score. */
  overall: number;
  features: FeatureScore[];
  summary: string;
};
/** A finished scan: the photo (saved on the phone) and its scores. */
export type PotentialScan = PotentialResult & { photoUri: string; at: string };

const KEY = 'potential.latest.v2';
const CONSENT_KEY = 'potential.consent.v1';

export async function loadLatestScan(): Promise<PotentialScan | null> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PotentialScan;
  } catch {
    return null;
  }
}

export async function saveLatestScan(scan: PotentialScan) {
  await AsyncStorage.setItem(KEY, JSON.stringify(scan)).catch(() => {});
}

/** App Store guideline 5.1.2: ask once before sending the selfie to Anthropic for scoring. */
export async function ensurePotentialConsent(): Promise<boolean> {
  if ((await AsyncStorage.getItem(CONSENT_KEY).catch(() => null)) === 'yes') return true;
  return new Promise((resolve) =>
    Alert.alert(
      'Send your selfie to be scored?',
      'To rate your features, your selfie is sent to Anthropic, the AI service that reads it. ' +
        'It’s only used for your scores and isn’t posted anywhere.',
      [
        { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
        {
          text: 'Allow',
          onPress: () => {
            AsyncStorage.setItem(CONSENT_KEY, 'yes').catch(() => {});
            resolve(true);
          },
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

/** Sends one selfie to the `potential` function and returns the scores. */
export async function ratePotential(imageBase64: string, mimeType: string): Promise<PotentialResult> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) throw new Error('Sign in with a real account to scan. The dev skip buttons have no account.');
  const { data, error } = await supabase.functions.invoke('potential', { body: { imageBase64, mimeType } });
  if (error) {
    let message = error.message;
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null);
      if (body?.error) message = body.error;
    }
    if (/Failed to send|fetch/i.test(message)) message = 'Can’t reach the scan service. Check your connection and try again.';
    throw new Error(message);
  }
  return data as PotentialResult;
}
