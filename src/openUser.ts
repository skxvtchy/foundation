import { router } from 'expo-router';

/** Opens someone's profile page. */
export const openUser = (username: string) =>
  router.push({ pathname: '/user/[username]', params: { username } });
