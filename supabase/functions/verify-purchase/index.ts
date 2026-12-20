// Called by the app after a purchase or restore: POST { transactionId, auto? } with the user's session.
// Confirms the subscription's current state with Apple, saves it for the caller, and returns whether it's active.
//
// `auto: true` is the app's quiet background sync. It never moves a subscription that already
// belongs to another account; only an explicit purchase or "Restore purchases" does that.

import { admin, callerId, cors, HttpError, isActive, json, latestTransaction, saveSubscription } from '../_shared/apple.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const userId = await callerId(req);
    const { transactionId, auto } = await req.json();
    const tx = await latestTransaction(String(transactionId));

    if (auto) {
      const { data: row } = await admin()
        .from('subscriptions')
        .select('user_id')
        .eq('original_transaction_id', tx.originalTransactionId)
        .maybeSingle();
      const owner = row?.user_id ?? tx.appAccountToken;
      if (owner && owner !== userId) return json(200, { active: false, otherAccount: true });
    }

    // A subscription follows the Apple ID: restoring it on another account moves it there.
    await saveSubscription(userId, tx);
    return json(200, {
      active: isActive(tx),
      productId: tx.productId,
      expiresAt: tx.expiresDate ? new Date(tx.expiresDate).toISOString() : null,
      status: tx.status ?? null,
      gracePeriodExpiresAt: tx.gracePeriodExpiresDate ? new Date(tx.gracePeriodExpiresDate).toISOString() : null,
    });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    console.error('[verify-purchase]', e);
    return json(status, { error: e instanceof Error ? e.message : 'Something went wrong' });
  }
});
