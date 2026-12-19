import { Linking, Platform } from 'react-native';

/** The Amazon Shopping app's own URL scheme (listed in app.json → ios.infoPlist.LSApplicationQueriesSchemes). */
/** Amazon's real store domains only (so look-alikes such as amazon.example.com don't count). */
const AMAZON_DOMAIN = /(^|\.)amazon\.(com|ca|com\.mx|com\.br|co\.uk|de|fr|it|es|nl|se|pl|com\.be|ie|com\.tr|ae|sa|eg|in|sg|com\.au|co\.jp|cn)$/i;

const APP_SCHEME = 'com.amazon.mobile.shopping.web://';

/** Our Amazon Associates tracking ID: added to every Amazon link the app opens. */
export const AMAZON_TAG = 'novicaxne-20';

const ASIN_IN_PATH = /\/(?:dp|gp\/product|gp\/aw\/d|product)\/([A-Z0-9]{10})(?:[/?]|$)/i;
/** Query parameters an Amazon link needs (a search's words and filters); everything else is tracking. */
const KEEP = ['k', 'i', 'rh', 'node', 's'];

/**
 * An Amazon link trimmed to what it needs, with our tag (replacing anyone else's):
 *   a product page -> https://www.amazon.com/dp/<ASIN>?tag=novicaxne-20
 *   anything else  -> the same page without tracking parameters, plus the tag.
 * Non-Amazon links come back unchanged.
 */
export function withAmazonTag(url: string): string {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return url;
  }
  if (!AMAZON_DOMAIN.test(u.hostname)) return url;
  const asin = u.pathname.match(ASIN_IN_PATH)?.[1]?.toUpperCase();
  if (asin) return `https://${u.hostname}/dp/${asin}?tag=${AMAZON_TAG}`;
  const out = new URL(`https://${u.hostname}${u.pathname.replace(/\/ref=[^/]*$/, '')}`);
  for (const k of KEEP) {
    const v = u.searchParams.get(k);
    if (v) out.searchParams.set(k, v);
  }
  out.searchParams.set('tag', AMAZON_TAG);
  return out.toString();
}

/**
 * Opens a product link in the Amazon app when it's installed, keeping the path and query (so the
 * affiliate tag stays), and in the browser otherwise. Non-Amazon links open normally.
 */
export async function openProductLink(link: string) {
  const url = withAmazonTag(link);
  let parsed: URL | null = null;
  try {
    parsed = new URL(url);
  } catch {
    // Not a full URL: let the system decide.
  }
  const isAmazon = parsed != null && AMAZON_DOMAIN.test(parsed.hostname);
  if (Platform.OS === 'ios' && isAmazon && parsed) {
    const appUrl = `${APP_SCHEME}${parsed.hostname}${parsed.pathname}${parsed.search}`;
    try {
      if (await Linking.canOpenURL(appUrl)) return await Linking.openURL(appUrl);
    } catch {
      // Fall through to the web link.
    }
  }
  // On iOS an amazon.com https link also opens the app through universal links when it's installed.
  await Linking.openURL(url).catch(() => {});
}
