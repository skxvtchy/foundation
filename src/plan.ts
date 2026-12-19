import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Concern, Profile } from './data/products';
import { daysBetween, today } from './dates';

export const PLAN_WEEKS = 8;

export type PlanWeek = { focus: string; tasks: string[] };
export type Plan = { title: string; goal: string; weeks: PlanWeek[] };

const BASICS = ['Morning and night routine, every day', 'SPF every morning, even indoors'];

const PLANS: Record<Concern | 'default', Plan> = {
  redness: {
    title: 'Calm the redness',
    goal: 'Calm redness',
    weeks: [
      { focus: 'Strip it back', tasks: ['Cleanser, moisturiser, SPF only', 'Lukewarm water, never hot', ...BASICS.slice(1)] },
      { focus: 'Find your triggers', tasks: ['Note anything that flares you up', 'Skip fragrance and strong acids'] },
      { focus: 'Repair the barrier', tasks: ['A ceramide moisturiser, twice a day', 'Pat dry, don’t rub'] },
      { focus: 'Repair the barrier', tasks: ['Keep it simple: nothing new this week', 'Weekly face scan'] },
      { focus: 'Add one calming step', tasks: ['Try niacinamide or centella, every other night'] },
      { focus: 'Settle in', tasks: ['Use the new step daily if skin is happy', 'Weekly face scan'] },
      { focus: 'Protect', tasks: ['Mineral SPF, reapply outdoors', 'Cool down after workouts'] },
      { focus: 'Review', tasks: ['Compare week 1 and now side by side', 'Keep what worked'] },
    ],
  },
  sensitivity: {
    title: 'Repair the barrier',
    goal: 'Stronger barrier',
    weeks: [
      { focus: 'Strip it back', tasks: ['Three products only: cleanse, cream, SPF', ...BASICS] },
      { focus: 'Gentle cleanse', tasks: ['A non-foaming cleanser', 'Cleanse once at night only'] },
      { focus: 'Repair the barrier', tasks: ['Ceramides morning and night', 'No scrubs or peels'] },
      { focus: 'Repair the barrier', tasks: ['Moisturise on damp skin', 'Weekly face scan'] },
      { focus: 'Hydrate', tasks: ['Add a fragrance-free hydrating serum'] },
      { focus: 'Settle in', tasks: ['Nothing new this week', 'Weekly face scan'] },
      { focus: 'Protect', tasks: ['SPF every day', 'Patch test anything new for 48 hours'] },
      { focus: 'Review', tasks: ['Compare week 1 and now side by side', 'Keep what worked'] },
    ],
  },
  acne: {
    title: 'Clear and balance',
    goal: 'Fewer breakouts',
    weeks: [
      { focus: 'Build the habit', tasks: [...BASICS, 'Change your pillowcase twice a week'] },
      { focus: 'Clean, not stripped', tasks: ['Gentle cleanser twice a day', 'Hands off your face'] },
      { focus: 'Add an active', tasks: ['Salicylic acid, 3 nights a week'] },
      { focus: 'Stay steady', tasks: ['Keep the active, don’t add more', 'Weekly face scan'] },
      { focus: 'Moisturise', tasks: ['An oil-free moisturiser, even if you’re oily'] },
      { focus: 'Stay steady', tasks: ['Purging is normal for a few weeks', 'Weekly face scan'] },
      { focus: 'Fade the marks', tasks: ['Niacinamide in the morning', 'SPF stops marks darkening'] },
      { focus: 'Review', tasks: ['Compare week 1 and now side by side', 'Keep what worked'] },
    ],
  },
  pores: {
    title: 'Refine your pores',
    goal: 'Smoother texture',
    weeks: [
      { focus: 'Build the habit', tasks: BASICS },
      { focus: 'Double cleanse', tasks: ['Oil cleanse at night, then your cleanser'] },
      { focus: 'Exfoliate', tasks: ['BHA, 2 nights a week'] },
      { focus: 'Stay steady', tasks: ['Keep it at 2 nights', 'Weekly face scan'] },
      { focus: 'Balance oil', tasks: ['Niacinamide in the morning'] },
      { focus: 'Settle in', tasks: ['BHA up to 3 nights if skin is happy', 'Weekly face scan'] },
      { focus: 'Protect', tasks: ['SPF every day: sun damage stretches pores'] },
      { focus: 'Review', tasks: ['Compare week 1 and now side by side', 'Keep what worked'] },
    ],
  },
  'dark-circles': {
    title: 'Brighten up',
    goal: 'Brighter under-eyes',
    weeks: [
      { focus: 'Build the habit', tasks: [...BASICS, '7 to 8 hours of sleep'] },
      { focus: 'Eye care', tasks: ['A caffeine eye cream every morning'] },
      { focus: 'Hydrate', tasks: ['Drink water through the day', 'Hydrating serum at night'] },
      { focus: 'Stay steady', tasks: ['Keep going', 'Weekly face scan'] },
      { focus: 'Brighten', tasks: ['Vitamin C in the morning'] },
      { focus: 'Settle in', tasks: ['Cold spoon or roller on puffy mornings', 'Weekly face scan'] },
      { focus: 'Protect', tasks: ['SPF around the eyes too'] },
      { focus: 'Review', tasks: ['Compare week 1 and now side by side', 'Keep what worked'] },
    ],
  },
  default: {
    title: 'Glow from the basics',
    goal: 'A routine that sticks',
    weeks: [
      { focus: 'Build the habit', tasks: BASICS },
      { focus: 'Know your skin', tasks: ['Weekly face scan', 'Note how your skin feels each day'] },
      { focus: 'Hydrate', tasks: ['Add a hydrating serum'] },
      { focus: 'Stay steady', tasks: ['Nothing new this week', 'Weekly face scan'] },
      { focus: 'Exfoliate gently', tasks: ['A gentle acid, once a week'] },
      { focus: 'Settle in', tasks: ['Keep it consistent', 'Weekly face scan'] },
      { focus: 'Protect', tasks: ['SPF every morning, reapply outdoors'] },
      { focus: 'Review', tasks: ['Compare week 1 and now side by side', 'Keep what worked'] },
    ],
  },
};

export function planFor(profile: Profile): Plan {
  const main = profile.concerns[0];
  return PLANS[main ?? 'default'];
}

const KEY = 'baddies.planStart';

/** When the plan started (the first time it was opened) and which week you're on, 1–8. */
export function usePlanWeek() {
  const [start, setStart] = useState<string | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((s) => {
        if (s) setStart(s);
        else {
          const t = today();
          AsyncStorage.setItem(KEY, t).catch(() => {});
          setStart(t);
        }
      })
      .catch(() => setStart(today()));
  }, []);
  const week = start ? Math.min(PLAN_WEEKS, Math.floor(daysBetween(start, today()) / 7) + 1) : 1;
  return { start, week };
}
