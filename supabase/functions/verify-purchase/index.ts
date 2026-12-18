// Called by the app after a purchase or restore: POST { transactionId } with the user's session.
// Confirms the transaction with Apple, saves it for the caller, and returns whether it's active.

import { callerId, cors, getTransaction, HttpError, isActive, json, saveSubscription } from '../_shared/apple.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const userId = await callerId(req);
    const { transactionId } = await req.json();
    const tx = await getTransaction(String(transactionId));
    // A subscription follows the Apple ID: restoring it on another account moves it there.
    await saveSubscription(userId, tx);
    return json(200, {
      active: isActive(tx),
      productId: tx.productId,
      expiresAt: tx.expiresDate ? new Date(tx.expiresDate).toISOString() : null,
    });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    console.error('[verify-purchase]', e);
    return json(status, { error: e instanceof Error ? e.message : 'Something went wrong' });
  }
});
