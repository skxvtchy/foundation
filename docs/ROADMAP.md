# Roadmap

## ✅ Built
- Onboarding with email + 6 questions → personalized 14-product kit (budget, skin type, concerns, coverage)
- Undertone quiz that refines shade picks
- AI try-on with Higgsfield: 8 styles (natural, soft glam, red lip, smoky eye, glass skin, sun-kissed, graphic liner, bridal), before/after, save to journal
- Progress journal: dated entries with photo, notes and products used; first-vs-latest comparison
- Tried products: usage counts, first/last used, Love / OK / Not for me ratings, custom products
- Rebrand to Baddies: script wordmark, rose splash screen with animated logo
- Native iOS tab bar (Expo Router `NativeTabs`), icon-only: Explore, Try on, Skin diary, Kit, Profile
- Skin diary: BeReal-style daily photo, month calendar of photos, streak, Day 1 vs latest
- Explore: "Actively using" products (last 14 days) and a community looks feed (sample posts, frontend only)
- Kit tab combining "For you" picks and "Tried"
- Profile: cover, stats, diary grid, skin profile, quick settings
- Skin type step in onboarding with image cards

## Next
- Accounts and sync (email is stored on the device only today; needs a backend for sign-in/verification)
- Real community feed: posting your own look, likes, follows (needs a backend; the feed is sample data today)
- Reminders to log your makeup / take today's photo

### Shade matching and skin
- Shade finder from a selfie: match foundation and concealer shades across brands, with lighting correction
- Cross-brand shade translator ("I'm 220 in Fenty, what's my Rare Beauty match?"). Needs a real, sourced shade database
- Skin type and concerns profile used to filter products by finish and ingredients
- Ingredient checker: allergens, comedogenic ingredients, fragrance, vegan / cruelty-free. Needs sourced ingredient data

### Social and fun
- Share looks: export a card with the photo and products used
- Weather-aware tips ("humid today, use setting spray")
- Challenges and streaks ("try one new look a week")
- Wishlist with price-drop alerts (needs a price data source)

## Ship
- App icon (splash screen done)
- Deploy the try-on server and set `EXPO_PUBLIC_TRYON_URL`
- EAS build → TestFlight / Play internal testing
