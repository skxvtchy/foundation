import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { isSupabaseConfigured, supabase } from './lib/supabase';

export const FOLLOWS_NEEDED = 5;
export const ENGAGE_NEEDED = 5;
export type SocialScan = { follows: number; engaged: number; status: 'locked' | 'available' | 'used' };
const NONE: SocialScan = { follows: 0, engaged: 0, status: 'locked' };

/** Progress toward the free scan for following 5 people and liking or commenting on 5 posts. */
export async function socialScanStatus(): Promise<SocialScan> {
  if (!isSupabaseConfigured) return NONE;
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return NONE;
  const { data, error } = await supabase.rpc('social_scan_status');
  return error || !data ? NONE : (data as SocialScan);
}

export async function spendSocialScan(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { data, error } = await supabase.rpc('use_social_scan');
  return !error && data === true;
}

/** Saves a like (or removes it) so it counts toward the free scan. Quietly does nothing signed out. */
export async function setPostLike(postId: string, myProfileId: string | undefined, liked: boolean) {
  if (!isSupabaseConfigured || !myProfileId) return;
  if (liked) await supabase.from('post_likes').upsert({ post_id: postId, profile_id: myProfileId });
  else await supabase.from('post_likes').delete().eq('post_id', postId).eq('profile_id', myProfileId);
}

const SENT_KEY = 'baddies.social-scan-offer';

/**
 * Tells the person about the offer once, ever: a notification the next evening at 6.
 * Only if notifications are already allowed; this never asks for permission itself.
 */
export async function scheduleSocialScanOfferOnce() {
  try {
    if (await AsyncStorage.getItem(SENT_KEY)) return;
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    const when = new Date();
    when.setDate(when.getDate() + 1);
    when.setHours(18, 0, 0, 0);
    await Notifications.scheduleNotificationAsync({
      identifier: 'social-scan-offer',
      content: {
        title: 'Get a free face scan 🎁',
        body: `Follow ${FOLLOWS_NEEDED} people and like or comment on ${ENGAGE_NEEDED} posts to unlock it.`,
        data: { kind: 'social-scan', url: '/scan' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
    await AsyncStorage.setItem(SENT_KEY, new Date().toISOString());
  } catch {
    // Notifications unavailable (web, older build): skip.
  }
}
