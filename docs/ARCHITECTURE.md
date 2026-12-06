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

## Try-on server (`server/`)
A tiny Node server that holds the Higgsfield API keys and calls Higgsfield on the app's behalf (Higgsfield doesn't allow calling its API directly from mobile apps). Look prompts live in `server/looks.mjs` so the app can't send arbitrary prompts. See [TRYON_SETUP.md](TRYON_SETUP.md).
