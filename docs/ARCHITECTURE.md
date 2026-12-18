# Architecture

## App (Expo SDK 58, TypeScript)
- **Navigation:** state-based routing in `App.tsx` (no router library). Five main screens share a bottom tab bar (`src/components/TabBar.tsx`): Home, Try on, Journal, My kit, Tried. Onboarding, the journal entry editor and the undertone quiz are full-screen without tabs.
- **Data:** everything is stored on the device with AsyncStorage (`src/useAppData.ts`, key `foundation.data.v2`): profile (incl. email), journal entries, product ratings and custom products. Journal photos are copied into the app's document folder (`src/photos.ts`).
- **Recommendations:** `src/recommend.ts` scores the product catalog (`src/data/products.ts`) against the onboarding profile — skin type, concerns, coverage, budget and skill level.

## Screens (`src/screens/`)
| Screen | Purpose |
| --- | --- |
| `OnboardingScreen` | Email + 6 questions → profile |
| `HomeScreen` | Try-on hero, journal summary, shortcuts |
| `TryOnScreen` | Selfie + style → AI preview, save to journal |
| `JournalScreen` / `EntryScreen` | Dated entries with photo, notes and products used |
| `ProductsScreen` | Your personalized kit |
| `MyProductsScreen` | Products tried, usage counts, ratings |
| `UndertoneScreen` | Undertone quiz that updates the profile |

## Try-on proxy (`supabase/functions/tryon`, `server/`)
The Higgsfield API keys stay server-side; a proxy calls Higgsfield on the app's behalf (Higgsfield doesn't allow calling its API directly from mobile apps). Release builds use the `tryon` Supabase Edge Function, which also requires a signed-in user with an active subscription; development uses the tiny Node server in `server/`. Look prompts live in `supabase/functions/_shared/looks.mjs` so the app can't send arbitrary prompts. See [TRYON_SETUP.md](TRYON_SETUP.md).
