# Foundation

An Expo / React Native mobile app for makeup: a quick onboarding builds a personalized product kit, AI try-on (Higgsfield) shows you in different makeup styles, and a dated progress journal tracks photos and the products you've used and tried.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** (must support SDK 58), or press `i` for the iOS Simulator / `a` for Android.

AI try-on needs the local proxy server in development (release builds use a Supabase Edge Function) — see [docs/TRYON_SETUP.md](docs/TRYON_SETUP.md).

## Docs
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — how the app is put together
- [docs/TRYON_SETUP.md](docs/TRYON_SETUP.md) — Higgsfield keys and the try-on server
- [docs/CICD.md](docs/CICD.md) — checks and deploys: staging and main
- [docs/ROADMAP.md](docs/ROADMAP.md) — what's built and what's next
