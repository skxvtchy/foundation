import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { useSocial } from '../SocialContext';

const KEY = 'baddies.pendingUsername';

/** Remember the username picked during onboarding until the new account can claim it. */
export function claimUsernameLater(username: string) {
  AsyncStorage.setItem(KEY, username).catch(() => {});
}

/**
 * New accounts are created at the end of onboarding, before their public profile has loaded.
 * Once it has, claim the username they picked (once; later changes go through Edit profile).
 */
export function UsernameSync() {
  const { me, updateMe } = useSocial();
  const meId = me?.id;
  const current = me?.username;
  useEffect(() => {
    if (!meId) return;
    AsyncStorage.getItem(KEY)
      .then(async (wanted) => {
        if (!wanted) return;
        await AsyncStorage.removeItem(KEY);
        // Best effort: if someone took it meanwhile, they keep the generated one and can change it later.
        if (wanted !== current) await updateMe({ username: wanted }).catch(() => {});
      })
      .catch(() => {});
  }, [meId, current, updateMe]);
  return null;
}
