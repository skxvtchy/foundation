import { router } from 'expo-router';

/**
 * The Baddies website (the web build of this app, e.g. hosted with `eas deploy`). Its /terms and
 * /privacy pages are the ones to give App Store Connect; inside the app the same pages open as screens.
 */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL || '').replace(/\/+$/, '');
export const TERMS_URL = WEB_URL ? `${WEB_URL}/terms` : '/terms';
export const PRIVACY_URL = WEB_URL ? `${WEB_URL}/privacy` : '/privacy';

/** Where people can reach you about their data or these terms. */
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL || '';

export const LEGAL_UPDATED = 'December 18, 2026';

/** Opens the Terms of Use or Privacy Policy page (an in-app screen; a page on the web). */
export function openLegal(page: 'terms' | 'privacy') {
  router.push(page === 'terms' ? '/terms' : '/privacy');
}
