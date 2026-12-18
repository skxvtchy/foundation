import { useEffect, useState } from 'react';
import { USERNAME_RE } from './components/Avatar';
import { isSupabaseConfigured } from './lib/supabase';
import { useSocial } from './SocialContext';

export type UsernameStatus = 'empty' | 'invalid' | 'checking' | 'available' | 'taken' | 'unchecked';

export const USERNAME_MESSAGE: Record<UsernameStatus, string> = {
  empty: '3–24 characters: letters, numbers, dots and underscores.',
  invalid: 'Use 3–24 lowercase letters, numbers, dots or underscores.',
  checking: 'Checking…',
  available: 'Available ✓',
  taken: 'That username is taken. Try another.',
  unchecked: 'Looks good. We’ll confirm it’s free when you’re online.',
};

/** Checks a username's format right away and whether it's free once typing pauses. */
export function useUsernameCheck(username: string, current?: string): UsernameStatus {
  const { usernameAvailable } = useSocial();
  const [result, setResult] = useState<{ name: string; free: boolean | null } | null>(null);
  const valid = USERNAME_RE.test(username);
  const same = !!current && username === current;

  useEffect(() => {
    if (!valid || same || !isSupabaseConfigured) return;
    let live = true;
    const t = setTimeout(() => {
      usernameAvailable(username)
        .then((free) => live && setResult({ name: username, free }))
        .catch(() => live && setResult({ name: username, free: null }));
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [username, valid, same, usernameAvailable]);

  if (!username) return 'empty';
  if (!valid) return 'invalid';
  if (same) return 'available';
  if (!isSupabaseConfigured) return 'unchecked';
  if (result?.name !== username) return 'checking';
  return result.free === null ? 'unchecked' : result.free ? 'available' : 'taken';
}
