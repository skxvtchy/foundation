// App Store Server Notifications V2 webhook (renewals, expirations, refunds).
// Set its URL in App Store Connect → App → App Information → App Store Server Notifications.
// Deploy with --no-verify-jwt: Apple calls it without a Supabase session.
//
// The notification body is only used to learn WHICH transaction changed; its details are then
// fetched from Apple's API with our key, so a forged notification can't grant anything.

import { admin, decodeJws, latestTransaction, saveSubscription } from '../_shared/apple.ts';

type Notification = {
  notificationType: string;
  subtype?: string;
  notificationUUID?: string;
  data?: { signedTransactionInfo?: string };
};

Deno.serve(async (req) => {
  try {
    const { signedPayload } = await req.json();
    const note = decodeJws<Notification>(signedPayload);
    const signedTx = note.data?.signedTransactionInfo;
    if (!signedTx) return new Response('ignored', { status: 200 });

    const { transactionId } = decodeJws<{ transactionId: string }>(signedTx);
    // Save the subscription's latest state, not this notification's transaction, so out-of-order
    // deliveries can't undo a renewal.
    const tx = await latestTransaction(transactionId);

    // Keep the subscription with whoever owns it now; fall back to the account set at purchase time.
    const { data: row } = await admin()
      .from('subscriptions')
      .select('user_id')
      .eq('original_transaction_id', tx.originalTransactionId)
      .maybeSingle();
    const userId = row?.user_id ?? tx.appAccountToken;
    // Grace period: DID_FAIL_TO_RENEW (subtype GRACE_PERIOD) keeps access until the grace date;
    // GRACE_PERIOD_EXPIRED ends it. Both come through here like any other change.
    if (userId)
      await saveSubscription(userId, tx, {
        event: note.notificationType,
        subtype: note.subtype,
        notificationUuid: note.notificationUUID,
      });

    console.log(`[app-store-notifications] ${note.notificationType}${note.subtype ? `:${note.subtype}` : ''} ${tx.originalTransactionId} ${tx.status ?? ''}`);
    return new Response('ok', { status: 200 });
  } catch (e) {
    console.error('[app-store-notifications]', e);
    // Non-2xx makes Apple retry later, which is what we want for transient failures.
    return new Response('error', { status: 500 });
  }
});
