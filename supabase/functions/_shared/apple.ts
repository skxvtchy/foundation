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
  purchaseDate?: number; // ms
  originalPurchaseDate?: number; // ms
  offerType?: number; // 1 = introductory offer (the free trial)
  offerDiscountType?: string; // 'FREE_TRIAL', 'PAY_AS_YOU_GO', ...
  price?: number; // milliunits: 9990 = 9.99
  currency?: string;
};

export type SubStatus = 'active' | 'grace_period' | 'billing_retry' | 'expired' | 'revoked';

/** A transaction plus the subscription's renewal state, as Apple reports it now. */
export type SubscriptionState = AppleTransaction & {
  status?: SubStatus;
  gracePeriodExpiresDate?: number; // ms; access continues until then while Apple retries payment
  autoRenewStatus?: number; // 1 on, 0 off
  autoRenewProductId?: string;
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
  let refused: HttpError | null = null;
  for (const host of [HOSTS.Production, HOSTS.Sandbox]) {
    const res = await fetch(`${host}/inApps/v1/transactions/${transactionId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 404) continue;
    // Production can answer 401 for sandbox purchases (TestFlight, App Review): try Sandbox before giving up.
    if (res.status === 401) {
      refused = new HttpError(502, `App Store API 401 from ${new URL(host).host}`);
      continue;
    }
    if (!res.ok) throw new HttpError(502, `App Store API ${res.status}: ${await res.text()}`);
    const { signedTransactionInfo } = await res.json();
    const tx = decodeJws<AppleTransaction>(signedTransactionInfo);
    if (tx.bundleId !== env('APPLE_BUNDLE_ID')) throw new HttpError(400, 'Transaction is for a different app');
    return tx;
  }
  throw refused ?? new HttpError(404, 'Transaction not found');
}

export type RenewalInfo = {
  gracePeriodExpiresDate?: number;
  autoRenewStatus?: number;
  autoRenewProductId?: string;
};
const STATUS: Record<number, SubStatus> = { 1: 'active', 2: 'expired', 3: 'billing_retry', 4: 'grace_period', 5: 'revoked' };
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
 * transaction plus its status and renewal info. Using this (not the transaction a notification or
 * the app named) means a late or out-of-order event can never roll a renewal back.
 */
export async function latestTransaction(transactionId: string): Promise<SubscriptionState> {
  const tx = await getTransaction(transactionId);
  const host = HOSTS[tx.environment] ?? HOSTS.Production;
  const res = await fetch(`${host}/inApps/v1/subscriptions/${tx.originalTransactionId}`, {
    headers: { Authorization: `Bearer ${await appleToken()}` },
  });
  if (!res.ok) return tx; // not a subscription (Lifetime) or Apple is down: use the transaction itself
  const body = (await res.json()) as StatusResponse;
  const last = body.data
    .flatMap((g) => g.lastTransactions)
    .find((t) => t.originalTransactionId === tx.originalTransactionId);
  if (!last) return tx;
  const latest: SubscriptionState = decodeJws<AppleTransaction>(last.signedTransactionInfo);
  if (latest.bundleId !== env('APPLE_BUNDLE_ID')) throw new HttpError(400, 'Transaction is for a different app');
  latest.status = STATUS[last.status];
  if (last.signedRenewalInfo) {
    const r = decodeJws<RenewalInfo>(last.signedRenewalInfo);
    latest.autoRenewStatus = r.autoRenewStatus;
    latest.autoRenewProductId = r.autoRenewProductId;
    // Only count the grace date while Apple says the subscription is actually in grace.
    if (last.status === 4) latest.gracePeriodExpiresDate = r.gracePeriodExpiresDate;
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

const iso = (ms?: number) => (ms ? new Date(ms).toISOString() : null);

/** The last moment the user keeps access: paid-through date, or the end of a billing grace period. */
const accessUntil = (tx: SubscriptionState) => Math.max(tx.expiresDate ?? 0, tx.gracePeriodExpiresDate ?? 0);

function statusOf(tx: SubscriptionState): SubStatus {
  if (tx.revocationDate) return 'revoked';
  if (tx.productId === LIFETIME_SKU) return 'active';
  if (tx.status) return tx.status;
  return (tx.expiresDate ?? 0) > Date.now() ? 'active' : 'expired';
}

/** What happened, for the history log: an App Store notification, or the app checking a purchase. */
export type SubEvent = { event: string; subtype?: string; notificationUuid?: string };

/** Saves the subscription's current state for userId and logs the event in subscription_events. */
export async function saveSubscription(userId: string, tx: SubscriptionState, ev: SubEvent = { event: 'VERIFY' }) {
  const db = admin();
  const now = new Date().toISOString();
  const status = statusOf(tx);
  const grace = status === 'grace_period' ? iso(tx.gracePeriodExpiresDate) : null;
  const row: Record<string, unknown> = {
    original_transaction_id: tx.originalTransactionId,
    user_id: userId,
    product_id: tx.productId,
    expires_at: expiresIso(tx),
    revoked_at: iso(tx.revocationDate),
    environment: tx.environment,
    status,
    grace_period_expires_at: grace,
    purchased_at: iso(tx.purchaseDate),
    original_purchased_at: iso(tx.originalPurchaseDate),
    in_trial: tx.offerType === 1 && tx.offerDiscountType === 'FREE_TRIAL',
    price: tx.price != null ? tx.price / 1000 : null,
    currency: tx.currency ?? null,
    last_event: ev.subtype ? `${ev.event}:${ev.subtype}` : ev.event,
    last_event_at: now,
    updated_at: now,
  };
  // Only overwrite renewal info when Apple gave it (Lifetime has none).
  if (tx.autoRenewStatus != null) row.auto_renew = tx.autoRenewStatus === 1;
  if (tx.autoRenewProductId) row.auto_renew_product_id = tx.autoRenewProductId;

  const { error } = await db.from('subscriptions').upsert(row);
  if (error) throw new HttpError(500, error.message);

  // History is best effort: a duplicate notification_uuid (Apple retrying) is simply skipped.
  const { error: logError } = await db.from('subscription_events').upsert(
    {
      notification_uuid: ev.notificationUuid ?? null,
      original_transaction_id: tx.originalTransactionId,
      user_id: userId,
      event: ev.event,
      subtype: ev.subtype ?? null,
      product_id: tx.productId,
      status,
      expires_at: expiresIso(tx),
      grace_period_expires_at: grace,
      environment: tx.environment,
    },
    { onConflict: 'notification_uuid', ignoreDuplicates: true },
  );
  if (logError) console.error('[subscription_events]', logError.message);
}

export const isActive = (tx: SubscriptionState) =>
  !tx.revocationDate && (tx.productId === LIFETIME_SKU || accessUntil(tx) > Date.now());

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
