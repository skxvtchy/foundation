// App Store Server API helpers. Every transaction is looked up directly from Apple
// with our own signed key, so the app can't fake a purchase.
//
// Secrets (supabase secrets set ...):
//   APPLE_ISSUER_ID    App Store Connect → Users and Access → Integrations → In-App Purchase (Issuer ID)
//   APPLE_KEY_ID       the key's ID
//   APPLE_PRIVATE_KEY  contents of the downloaded SubscriptionKey_XXXX.p8 file
//   APPLE_BUNDLE_ID    the app's bundle identifier, e.g. com.yourname.baddies

import { importPKCS8, SignJWT } from 'npm:jose@5';
import { createClient } from 'npm:@supabase/supabase-js@2';

const HOSTS = {
  Production: 'https://api.storekit.itunes.apple.com',
  Sandbox: 'https://api.storekit-sandbox.itunes.apple.com',
} as const;

export type AppleTransaction = {
  transactionId: string;
  originalTransactionId: string;
  bundleId: string;
  productId: string;
  expiresDate?: number; // ms
  revocationDate?: number; // ms
  appAccountToken?: string; // the Supabase user id the app passed at purchase time
  environment: 'Production' | 'Sandbox';
};

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing secret ${name}`);
  return v;
}

async function appleToken(): Promise<string> {
  const key = await importPKCS8(env('APPLE_PRIVATE_KEY').replace(/\\n/g, '\n'), 'ES256');
  return new SignJWT({ bid: env('APPLE_BUNDLE_ID') })
    .setProtectedHeader({ alg: 'ES256', kid: env('APPLE_KEY_ID'), typ: 'JWT' })
    .setIssuer(env('APPLE_ISSUER_ID'))
    .setAudience('appstoreconnect-v1')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key);
}

/** Reads the payload of a JWS. Only use on data that came straight from Apple's API over TLS. */
export function decodeJws<T>(jws: string): T {
  const part = jws.split('.')[1];
  const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(json, (c) => c.charCodeAt(0))));
}

/** Looks a transaction up in Production first, then Sandbox (TestFlight / sandbox testers). */
export async function getTransaction(transactionId: string): Promise<AppleTransaction> {
  if (!/^\d+$/.test(transactionId)) throw new HttpError(400, 'Invalid transactionId');
  const token = await appleToken();
  for (const host of [HOSTS.Production, HOSTS.Sandbox]) {
    const res = await fetch(`${host}/inApps/v1/transactions/${transactionId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 404) continue;
    if (!res.ok) throw new HttpError(502, `App Store API ${res.status}: ${await res.text()}`);
    const { signedTransactionInfo } = await res.json();
    const tx = decodeJws<AppleTransaction>(signedTransactionInfo);
    if (tx.bundleId !== env('APPLE_BUNDLE_ID')) throw new HttpError(400, 'Transaction is for a different app');
    return tx;
  }
  throw new HttpError(404, 'Transaction not found');
}

type RenewalInfo = { gracePeriodExpiresDate?: number };
type StatusResponse = {
  data: {
    lastTransactions: {
      originalTransactionId: string;
      status: number; // 1 active, 2 expired, 3 billing retry, 4 billing grace period, 5 revoked
      signedTransactionInfo: string;
      signedRenewalInfo?: string;
    }[];
  }[];
};

/**
 * The subscription's CURRENT state, whichever of its transactions you start from: Apple's latest
 * transaction plus its status. Using this (not the transaction a notification or the app named)
 * means a late or out-of-order event can never roll a renewal back, and a billing grace period
 * counts as active.
 */
export async function latestTransaction(transactionId: string): Promise<AppleTransaction> {
  const tx = await getTransaction(transactionId);
  const host = HOSTS[tx.environment] ?? HOSTS.Production;
  const res = await fetch(`${host}/inApps/v1/subscriptions/${tx.originalTransactionId}`, {
    headers: { Authorization: `Bearer ${await appleToken()}` },
  });
  if (!res.ok) return tx; // fall back to the transaction itself
  const body = (await res.json()) as StatusResponse;
  const last = body.data
    .flatMap((g) => g.lastTransactions)
    .find((t) => t.originalTransactionId === tx.originalTransactionId);
  if (!last) return tx;
  const latest = decodeJws<AppleTransaction>(last.signedTransactionInfo);
  if (latest.bundleId !== env('APPLE_BUNDLE_ID')) throw new HttpError(400, 'Transaction is for a different app');
  // In a billing grace period Apple keeps access on while it retries the payment.
  if (last.status === 4 && last.signedRenewalInfo) {
    const grace = decodeJws<RenewalInfo>(last.signedRenewalInfo).gracePeriodExpiresDate;
    if (grace && grace > (latest.expiresDate ?? 0)) latest.expiresDate = grace;
  }
  if (last.status === 5 && !latest.revocationDate) latest.revocationDate = Date.now();
  return latest;
}

export const admin = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

// Lifetime is a one-time purchase with no expiry date: it stays active unless Apple revokes it.
export const LIFETIME_SKU = 'baddies.lifetime';
const FOREVER = '9999-12-31T00:00:00.000Z';
const expiresIso = (tx: AppleTransaction) =>
  tx.productId === LIFETIME_SKU ? FOREVER : tx.expiresDate ? new Date(tx.expiresDate).toISOString() : null;

/** Saves the transaction's subscription state for userId. */
export async function saveSubscription(userId: string, tx: AppleTransaction) {
  const { error } = await admin()
    .from('subscriptions')
    .upsert({
      original_transaction_id: tx.originalTransactionId,
      user_id: userId,
      product_id: tx.productId,
      expires_at: expiresIso(tx),
      revoked_at: tx.revocationDate ? new Date(tx.revocationDate).toISOString() : null,
      environment: tx.environment,
      updated_at: new Date().toISOString(),
    });
  if (error) throw new HttpError(500, error.message);
}

export const isActive = (tx: AppleTransaction) =>
  !tx.revocationDate && (tx.productId === LIFETIME_SKU || (tx.expiresDate ?? 0) > Date.now());

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

/** The signed-in Supabase user who called the function, from the Authorization header. */
export async function callerId(req: Request): Promise<string> {
  const jwt = req.headers.get('Authorization')?.replace(/^Bearer /, '');
  if (!jwt) throw new HttpError(401, 'Not signed in');
  const { data, error } = await admin().auth.getUser(jwt);
  if (error || !data.user) throw new HttpError(401, 'Not signed in');
  return data.user.id;
}
