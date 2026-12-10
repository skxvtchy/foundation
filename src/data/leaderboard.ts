/**
 * Sample community members for the leaderboards until there's a backend.
 * `streak` = current photo streak, `days` = days logged this month.
 */
export type Member = { user: string; avatar: string; streak: number; days: number };

export const MEMBERS: Member[] = [
  { user: 'skinbyari', avatar: '#E8A9AE', streak: 31, days: 8 },
  { user: 'glowwithmaya', avatar: '#C76B3A', streak: 18, days: 7 },
  { user: 'linework.lu', avatar: '#111111', streak: 12, days: 6 },
  { user: 'jas.beats', avatar: '#2B1E24', streak: 9, days: 6 },
  { user: 'noor.smokes', avatar: '#5A4F55', streak: 5, days: 4 },
  { user: 'every.day.em', avatar: '#C99A7E', streak: 3, days: 3 },
  { user: 'bronzedbybea', avatar: '#E8A86B', streak: 1, days: 2 },
];
