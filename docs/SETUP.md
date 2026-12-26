# Baddies setup checklist

What you need to do outside the code to turn on accounts, subscriptions and AI try-on.

Every variable is listed in `.env.example`: copy it to `.env.local` and fill it in as you go.

## 1. Supabase (accounts)

1. Copy `.env.example` → `.env.local` and fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
2. **Authentication → Sign In / Providers → Email**: make sure Email is enabled. Sign-in and email sign-up both use a 6-digit code (no passwords).
3. **Authentication → Email Templates**: in both **Magic Link** and **Confirm signup**, make sure the body includes `{{ .Token }}` (the app asks for the 6-digit code, not a link). Set **Email OTP Length** to 6 under Providers → Email if it isn't already.
4. **Authentication → SMTP Settings**: connect Resend (the built-in sender only allows a few emails an hour).
5. **Authentication → URL Configuration → Redirect URLs**: add `foundation://auth-callback` and `exp://**`.
6. **Database tables**: run `supabase db push` (see section 4), or paste each file in `supabase/migrations/` into SQL Editor → Run, oldest first.

## 2. Google sign-in

1. Google Cloud Console → APIs & Services → Credentials → **Create OAuth client ID → Web application**.
2. Authorized redirect URI: `https://<your-project>.supabase.co/auth/v1/callback`.
3. Paste the client ID and secret into Supabase → Providers → **Google**.

## 3. Apple (developer account, Sign in with Apple, subscriptions)

1. Join the Apple Developer Program ($99/year).
2. Pick a bundle ID and add it to `app.json` → `expo.ios.bundleIdentifier` (e.g. `com.yourname.baddies`).
3. Supabase → Providers → **Apple**: turn on, put the bundle ID in **Client IDs** (add `host.exp.Exponent` to test sign-in in Expo Go).
4. App Store Connect → create the app with that bundle ID.
5. **Agreements, Tax, and Banking**: accept the **Paid Apps** agreement and add bank + tax info (purchases fail without it).
6. Your app → **Subscriptions**: create **one** subscription group with exactly these product IDs, ranking Pro above Plus:

   | Product ID | Length | Price | Level |
   |---|---|---|---|
   | `baddies.pro.yearly` | 1 year | $167.99 | 1 |
   | `baddies.pro.monthly` | 1 month | $19.99 | 1 |
   | `baddies.pro.yearly.gift` (optional, the one-time offer shown when someone closes the paywall) | 1 year | $67.99 | 1 |
   | `baddies.plus.yearly` | 1 year | $83.99 | 2 |
   | `baddies.plus.monthly` | 1 month | $9.99 | 2 |

   Give each one an introductory offer → **Free**, 1 week. The IDs must match `LEVELS` and `GIFT_SKU` in `src/iap.ts`, or the paywall says "Couldn't load plans from the App Store". If you change them there, also update `supabase/functions/tryon/index.ts`, which sets the weekly scans from the ID.

   Fill in display name, price, and a review screenshot for each.
7. **Users and Access → Integrations → In-App Purchase**: generate a key. Note the **Issuer ID** and **Key ID**, download the `.p8` file (you only get one download).
8. **Users and Access → Sandbox → Testers**: create a sandbox Apple ID for test purchases.

## 4. Supabase edge functions (purchase checks)

Install the Supabase CLI, then from the project folder:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase secrets set APPLE_ISSUER_ID=... APPLE_KEY_ID=... APPLE_BUNDLE_ID=com.yourname.baddies
supabase secrets set APPLE_PRIVATE_KEY="$(cat ~/Downloads/SubscriptionKey_XXXX.p8)"
supabase functions deploy verify-purchase
supabase functions deploy delete-account
supabase functions deploy app-store-notifications --no-verify-jwt
```

Then in App Store Connect → your app → **App Information → App Store Server Notifications**, set both the Production and Sandbox URL to
`https://<your-project>.supabase.co/functions/v1/app-store-notifications` (Version 2). This keeps renewals, cancellations and refunds in sync.

## 5. Legal pages

- Host a **privacy policy** and set `EXPO_PUBLIC_PRIVACY_URL` in `.env.local` (Apple requires it on the paywall and in App Store Connect).
- Terms default to Apple's standard EULA; set `EXPO_PUBLIC_TERMS_URL` if you have your own.
- App Store Connect → **App Privacy**: declare email, user content (photos), and purchase history; note that photos go to a third-party AI provider (Higgsfield) only with consent.

## 6. Build and test

In-app purchases and Sign in with Apple need a development build (not Expo Go):

```bash
npx eas-cli@latest build --profile development --platform ios
```

Install it on your iPhone, sign in, finish onboarding, and buy with your sandbox tester. Purchases are free in sandbox and renew quickly (a yearly plan renews every hour).

## 7. AI try-on (Higgsfield)

Release builds call the `tryon` Supabase Edge Function. Upload the Higgsfield keys from https://console.higgsfield.ai as secrets and deploy it:

```bash
supabase secrets set HF_API_KEY_ID=... HF_API_KEY_SECRET=...
supabase functions deploy tryon
```

For local development, put the same keys in `.env.local` and run `npm run tryon-server`. Details in [TRYON_SETUP.md](TRYON_SETUP.md).
It powers the Glam tab: the final-look preview and the step-by-step mode, which makes a new image of the user's face for every makeup step.
