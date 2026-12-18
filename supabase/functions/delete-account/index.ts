// Deletes the caller's account (Apple requires in-app account deletion).
// Their rows in subscriptions, referral_codes and referrals go with it (on delete cascade).
// Note: deleting the account does not cancel an App Store subscription; the user does that in Settings.

import { admin, callerId, cors, HttpError, json } from '../_shared/apple.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const userId = await callerId(req);
    const { error } = await admin().auth.admin.deleteUser(userId);
    if (error) throw new HttpError(500, error.message);
    return json(200, { ok: true });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return json(status, { error: e instanceof Error ? e.message : 'Something went wrong' });
  }
});
