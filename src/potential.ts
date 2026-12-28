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
/** The scores sorted into areas, each with its own widget. Every key is in exactly one. */
export const AREAS: { title: string; keys: FeatureKey[] }[] = [
  { title: 'Tone and glow', keys: ['radiance', 'clarity', 'redness', 'pigmentation', 'sun_damage'] },
  { title: 'Pores and texture', keys: ['pores', 'texture', 'blackheads', 'acne'] },
  { title: 'Hydration', keys: ['hydration', 'barrier', 'sensitivity'] },
  { title: 'Firmness and eyes', keys: ['firmness', 'fine_lines', 'under_eyes'] },
  { title: 'Brows, lashes, lips', keys: ['eyebrows', 'eyelashes', 'lips'] },
];

/** A score in words. The cut-offs are the bands the scan itself scores by. */
export const gradeWord = (score: number) =>
  score >= 95 ? 'Flawless' : score >= 85 ? 'Very good' : score >= 70 ? 'Good' : score >= 50 ? 'Fair' : 'Needs care';

export const average = (features: { score: number }[]) =>
  features.length ? Math.round(features.reduce((sum, f) => sum + f.score, 0) / features.length) : 0;

/** score is 0 to 100; 100 means nothing to improve. */
export type FeatureScore = {
  key: FeatureKey;
  score: number;
  status: string;
  /** What to do about it. */
  comment: string;
  // Missing on scans made before these were added.
  /** What's visible in the photo, and where. */
  seen?: string;
  /** Ingredients or product types that help. */
  helps?: string[];
  /** What to go easy on. */
  avoid?: string;
  /** How soon a steady routine shows. */
  timeframe?: string;
};
export type PotentialResult = {
  /** How close you are to your natural potential: the average of every score. */
  overall: number;
  features: FeatureScore[];
  summary: string;
};
/** A finished scan: the photo (saved on the phone) and its scores. */
export type PotentialScan = PotentialResult & { photoUri: string; at: string };

const KEY = 'potential.history.v1';
const OLD_KEY = 'potential.latest.v2';
const CONSENT_KEY = 'potential.consent.v1';

/** Every scan on this phone, newest first. */
export async function loadScans(): Promise<PotentialScan[]> {
  const [history, latest] = await Promise.all([KEY, OLD_KEY].map((k) => AsyncStorage.getItem(k).catch(() => null)));
  try {
    if (history) return JSON.parse(history) as PotentialScan[];
    // Before 1.1 only the latest scan was kept.
    return latest ? [JSON.parse(latest) as PotentialScan] : [];
  } catch {
    return [];
  }
}

export async function saveScans(scans: PotentialScan[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(scans)).catch(() => {});
}

/** App Store guideline 5.1.2: ask once before sending the selfie to Anthropic for scoring. */
export async function ensurePotentialConsent(): Promise<boolean> {
  if ((await AsyncStorage.getItem(CONSENT_KEY).catch(() => null)) === 'yes') return true;
  return new Promise((resolve) =>
    Alert.alert(
      'Send your selfie to be read?',
      'To score your skin or find your colors, your selfie is sent to Anthropic, the AI service that reads it. ' +
        'It’s only used for your results and isn’t posted anywhere.',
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
export const ratePotential = (imageBase64: string, mimeType: string) => invokeScan<PotentialResult>({ imageBase64, mimeType });

/** Calls the `potential` function, with its errors in plain words. kind 'color' asks for the color season instead of scores, 'look' for the makeup in the pictures. */
export async function invokeScan<T>(
  body: { imageBase64: string; mimeType: string; kind?: 'color' } | { kind: 'look'; images: { imageBase64: string; mimeType: string }[] },
): Promise<T> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) throw new Error('Sign in with a real account to scan. The dev skip buttons have no account.');
  const { data, error } = await supabase.functions.invoke('potential', { body });
  if (error) {
    let message = error.message;
    if (error instanceof FunctionsHttpError) {
      const reply = await error.context.json().catch(() => null);
      if (reply?.error) message = reply.error;
    }
    if (/Failed to send|fetch/i.test(message)) message = 'Can’t reach the scan service. Check your connection and try again.';
    throw new Error(message);
  }
  return data as T;
}
