import type { ReactNode } from 'react';

/**
 * Page title and meta tags for the website only. On iOS, Expo Router's <Head> drives Handoff and throws
 * unless a hosted origin is configured, so the app renders nothing here.
 */
export function WebHead(_props: { children?: ReactNode }) {
  return null;
}
