import AsyncStorage from '@react-native-async-storage/async-storage';
import { SymbolViewProps } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from './AppDataContext';
import { Category, Profile, findProduct } from './data/products';
import { today } from './dates';

export type RoutineTime = 'morning' | 'night';

export type RoutineStep = {
  key: string;
  label: string;
  /** What the step is for, shown under it on the Routine page. */
  hint: string;
  minutes: number;
  icon: SymbolViewProps['name'];
  /** Products of this kind you've marked as opened fill the step in. */
  category?: Category;
  /** One you added yourself (long-press it on the Routine page to remove). */
  custom?: boolean;
};

const CLEANSE: RoutineStep = {
  key: 'cleanse', label: 'Cleanse', hint: 'Lukewarm water, 30 seconds', minutes: 1, category: 'cleanser',
  icon: { ios: 'drop', android: 'water_drop', web: 'water_drop' },
};
const TREAT: RoutineStep = {
  key: 'treat', label: 'Serum', hint: 'A few drops, pat it in', minutes: 1,
  icon: { ios: 'eyedropper', android: 'colorize', web: 'colorize' },
};
const MOISTURISE: RoutineStep = {
  key: 'moisturise', label: 'Cream', hint: 'A pea-sized amount', minutes: 1, category: 'moisturizer',
  icon: { ios: 'circle.circle', android: 'spa', web: 'spa' },
};
const SPF: RoutineStep = {
  key: 'spf', label: 'SPF', hint: 'Two finger lengths, every morning', minutes: 1, category: 'sunscreen',
  icon: { ios: 'sun.max', android: 'light_mode', web: 'light_mode' },
};

const step = (key: string, label: string, hint: string, ios: string, md: string, minutes = 1, category?: Category): RoutineStep => ({
  key, label, hint, minutes, category, icon: { ios: ios as never, android: md as never, web: md as never },
});

/**
 * Your routine, built from your skin profile: everyone gets the basics (cleanse, treat,
 * moisturise, SPF in the morning), and your skin type, concerns and experience add steps.
 * Someone new gets a short routine; someone confident gets the full one.
 */
export function routineFor(profile: Profile | null): Record<RoutineTime, RoutineStep[]> {
  const type = profile?.skinType ?? 'normal';
  const concerns = new Set(profile?.concerns ?? []);
  const skill = profile?.skill ?? 'some';
  const sensitive = concerns.has('sensitivity') || concerns.has('redness');
  const full = skill !== 'new';

  const serumHint = concerns.has('acne')
    ? 'Niacinamide or salicylic acid, a few drops'
    : concerns.has('redness')
      ? 'Something soothing, like centella or azelaic acid'
      : concerns.has('pores')
        ? 'Niacinamide, a few drops'
        : 'Vitamin C, a few drops, pat it in';
  const creamHint =
    type === 'oily' ? 'A light gel cream' : type === 'dry' ? 'A rich cream, while skin is still damp' : type === 'combo' ? 'Light on the T-zone, more on the cheeks' : 'A pea-sized amount';
  const toner = (type === 'oily' || type === 'combo' || concerns.has('pores')) && full;
  const eye = concerns.has('dark-circles');

  const morning: RoutineStep[] = [
    { ...CLEANSE, hint: sensitive ? 'A gentle, fragrance-free cleanser' : CLEANSE.hint },
    ...(toner ? [step('tone', 'Toner', 'Pat onto damp skin', 'humidity', 'water', 1)] : []),
    { ...TREAT, hint: serumHint },
    ...(eye ? [step('eye', 'Eye cream', 'Tap gently with your ring finger', 'eye', 'visibility', 1)] : []),
    { ...MOISTURISE, hint: creamHint },
    SPF,
  ];

  const night: RoutineStep[] = [
    ...(full && profile?.coverage === 'full' ? [step('oil-cleanse', 'Makeup remover', 'Balm or oil first, to melt makeup and SPF', 'drop.halffull', 'opacity', 1)] : []),
    { ...CLEANSE, hint: sensitive ? 'A gentle, fragrance-free cleanser' : CLEANSE.hint },
    ...((concerns.has('acne') || concerns.has('pores')) && !sensitive && full
      ? [step('exfoliate', 'Exfoliate', 'BHA, 2–3 nights a week', 'sparkles', 'auto_awesome', 1)]
      : []),
    skill === 'confident' && !sensitive
      ? step('retinol', 'Retinol', 'A pea-sized amount, skip if irritated', 'moon.stars', 'bedtime', 1)
      : { ...TREAT, hint: serumHint },
    ...(eye ? [step('eye', 'Eye cream', 'Tap gently with your ring finger', 'eye', 'visibility', 1)] : []),
    { ...MOISTURISE, hint: creamHint },
    ...(type === 'dry' && full ? [step('oil', 'Face oil', 'Two drops, pressed in last', 'drop.fill', 'water_drop', 1)] : []),
  ];
  return { morning, night };
}

/** Steps you add yourself, kept on this phone. */
export type CustomStep = { key: string; label: string; hint: string };
type CustomSteps = Record<RoutineTime, CustomStep[]>;
const CUSTOM_KEY = 'baddies.customRoutine';
const CUSTOM_ICON: RoutineStep['icon'] = { ios: 'star', android: 'star', web: 'star' };
const asStep = (c: CustomStep): RoutineStep => ({ ...c, minutes: 1, icon: CUSTOM_ICON, custom: true });

/** Morning until 3pm, night after. */
export const currentRoutine = (): RoutineTime => (new Date().getHours() < 15 ? 'morning' : 'night');

type Checks = { date: string; morning: string[]; night: string[] };
const KEY = 'baddies.routineChecks';
const blank = (): Checks => ({ date: today(), morning: [], night: [] });

/**
 * Today's routine: the steps, which are ticked off, and the product you use for each (from the
 * products you've marked as opened). Ticking a step that has a product adds it to today's log.
 * Ticks reset each day.
 */
export function useRoutine() {
  const { opened, customProducts, entries, saveEntry, profile } = useApp();
  const [checks, setChecks] = useState<Checks>(blank);
  const [custom, setCustom] = useState<CustomSteps>({ morning: [], night: [] });

  useEffect(() => {
    AsyncStorage.getItem(CUSTOM_KEY)
      .then((raw) => raw && setCustom(JSON.parse(raw) as CustomSteps))
      .catch(() => {});
  }, []);
  const saveCustom = (next: CustomSteps) => {
    setCustom(next);
    AsyncStorage.setItem(CUSTOM_KEY, JSON.stringify(next)).catch(() => {});
  };
  const addStep = (time: RoutineTime, label: string, hint: string) => {
    const clean = label.trim().slice(0, 40);
    if (!clean) return;
    saveCustom({ ...custom, [time]: [...custom[time], { key: `custom-${Date.now()}`, label: clean, hint: hint.trim().slice(0, 80) || 'Your own step' }] });
  };
  const removeStep = (time: RoutineTime, key: string) => saveCustom({ ...custom, [time]: custom[time].filter((s) => s.key !== key) });

  // Built from your profile, then your own steps on the end.
  const steps = useMemo(() => {
    const base = routineFor(profile);
    return { morning: [...base.morning, ...custom.morning.map(asStep)], night: [...base.night, ...custom.night.map(asStep)] };
  }, [profile, custom]);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as Checks) : null;
        if (saved?.date === today()) setChecks(saved);
      })
      .catch(() => {});
  }, []);

  /** The opened product used for each category, newest opened first. */
  const productFor = useMemo(() => {
    const out: Partial<Record<Category, { id: string; name: string; brand: string }>> = {};
    for (const [id] of Object.entries(opened).sort((a, b) => b[1].localeCompare(a[1]))) {
      const p = findProduct(id, customProducts);
      if (p && !out[p.category]) out[p.category] = { id, name: p.name, brand: p.brand };
    }
    return out;
  }, [opened, customProducts]);

  const toggle = useCallback(
    (time: RoutineTime, step: RoutineStep) => {
      const cur = checks.date === today() ? checks : blank();
      const done = cur[time].includes(step.key);
      const next = { ...cur, [time]: done ? cur[time].filter((k) => k !== step.key) : [...cur[time], step.key] };
      setChecks(next);
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      // Ticking off a step logs its product to today, so it shows in your history and charts.
      const product = step.category && productFor[step.category];
      if (!done && product) {
        const t = today();
        const entry = entries.find((e) => e.date === t && !e.lookId) ?? { id: `${t}-routine`, date: t, note: '', productIds: [] };
        if (!entry.productIds.includes(product.id)) saveEntry({ ...entry, productIds: [...entry.productIds, product.id] });
      }
    },
    [checks, productFor, entries, saveEntry],
  );

  const isDone = (time: RoutineTime, key: string) => checks.date === today() && checks[time].includes(key);
  const progress = (time: RoutineTime) => {
    const list = steps[time];
    const done = list.filter((s) => isDone(time, s.key)).length;
    const left = list.filter((s) => !isDone(time, s.key)).reduce((n, s) => n + s.minutes, 0);
    return { done, total: list.length, minutesLeft: left };
  };

  return { steps, productFor, toggle, isDone, progress, addStep, removeStep };
}
