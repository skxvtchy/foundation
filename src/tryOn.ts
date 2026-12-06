import Constants from 'expo-constants';
import { Undertone } from './data/undertone';

/**
 * Where the try-on server lives. Set EXPO_PUBLIC_TRYON_URL for a deployed server;
 * in development we default to port 8787 on the same machine running Expo.
 */
function serverUrl(): string {
  const env = process.env.EXPO_PUBLIC_TRYON_URL;
  if (env) return env.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:8787`;
}

export async function tryOnLook(opts: {
  imageBase64: string;
  mimeType: string;
  lookId: string;
  undertone: Undertone;
}): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${serverUrl()}/try-on`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(opts),
    });
  } catch {
    throw new Error(`Can't reach the try-on server at ${serverUrl()}. Is it running? (npm run tryon-server)`);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.url) throw new Error(body.error ?? `Try-on failed (${res.status})`);
  return body.url as string;
}
