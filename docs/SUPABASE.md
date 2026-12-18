# Connecting Baddies to Supabase

The app reads two values from environment variables. Without them it still runs, but
sign-in, invite codes and the "joined" count are turned off.

## 1. Create the project

1. Go to https://supabase.com/dashboard and create a project (any region and password).
2. Open **Project Settings → API keys** (or the green **Connect** button).
3. Copy the **Project URL** and the **publishable key** (`sb_publishable_…`).
   Do not use the `service_role` / secret key. It bypasses all security and must never ship in an app.

## 2. Add the `.env.local` file

From the project folder:

```bash
cp .env.example .env.local
```

Then edit `.env.local`:

```
EXPO_PUBLIC_SUPABASE_URL=https://abcdefghijkl.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
```

- `.env.local` is in `.gitignore`, so it won't be committed.
- Only variables that start with `EXPO_PUBLIC_` reach the app, and they're baked in when the
  bundle is built. Restart the dev server after changing them: `npx expo start --clear`.
- For EAS builds, add the same two values in the EAS dashboard (Project → Environment variables)
  or with `npx eas-cli@latest env:create`.

## 3. Turn on email-code sign-in

The app signs people in with a 6-digit code (`signInWithOtp` + `verifyOtp`).

1. **Authentication → Sign In / Providers → Email**: make sure Email is enabled.
2. **Authentication → Emails → Templates → Magic Link**: the default template only sends a link.
   Add the code so people can type it in, e.g.:
   ```html
   <h2>Your Baddies code</h2>
   <p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
   ```
3. Supabase's built-in email sender is rate-limited (a few emails an hour). For real users, set up
   custom SMTP under **Authentication → Emails → SMTP settings** (e.g. Resend).

## 4. Create the referral tables

Open **SQL Editor → New query**, paste all of [`supabase/migrations/20261201000000_referrals.sql`](../supabase/migrations/20261201000000_referrals.sql) and click **Run**.
It creates:

| Object | What it does |
| --- | --- |
| `referral_codes` | Each user's invite code (one per user). |
| `referrals` | Who invited whom. A person can only be referred once and can't use their own code. |
| `register_referral_code(code)` | Called when the profile loads, to save the user's code. |
| `redeem_referral(code)` | Called after onboarding if they entered a code. Returns `ok`, `unknown-code`, `own-code` or `already-redeemed`. |
| `my_referral_count()` | The "N joined" number on the Invite friends card. |

Row Level Security is on: users can only read their own rows, and all writes go through these functions.

## 5. Check it works

1. Restart the dev server with `--clear` and reload the app.
2. Sign in with an email, finish onboarding, open the **You** tab and note your invite code.
3. Sign out, sign in with a second email, and enter the first account's code on the
   "Got an invite code?" step.
4. In Supabase, **Table Editor → referrals** shows a row, and the first account's
   Invite friends card shows "1 joined".

## Website waitlist and onboarding records

Migrations `20261222000000_waitlist_onboarding.sql` and `20261222010000_waitlist_grants.sql` add:

| Object | What it does |
| --- | --- |
| `onboarding` | One row per account that finished onboarding (skin answers only). A new phone restores from it instead of asking again. |
| `save_onboarding(answers)` | Called when onboarding finishes, and once per launch for accounts that onboarded earlier. |
| `waitlist` | Accounts made on the website. Making an account is how you join. |
| `join_waitlist(source)` / `my_waitlist_status()` | Join once; read your place in line, the list size and whether you've already onboarded in the app. |

Apply new migrations with `supabase db push --remote`. The website itself is the web build of the app:
`/` is the waitlist, `/terms` and `/privacy` are the legal pages (also opened as screens inside the app).
