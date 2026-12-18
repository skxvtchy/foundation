# AI try-on setup (Higgsfield)

The app never holds API keys. It sends the selfie to a small proxy, which uploads it to Higgsfield, runs the edit model and returns the result URL. Look prompts live in `supabase/functions/_shared/looks.mjs`, shared by both proxies, so the app can only ask for known looks.

| Build | Proxy | URL |
| --- | --- | --- |
| Release (TestFlight, App Store) | `supabase/functions/tryon` (Edge Function) | `EXPO_PUBLIC_SUPABASE_URL` + `/functions/v1/tryon` |
| Development | `server/tryon-server.mjs` (Node) | your computer's IP, port 8787 |

`EXPO_PUBLIC_TRYON_URL` overrides both: set it to `https://<project-ref>.supabase.co/functions/v1/tryon` to test the hosted function from a dev build, or to `local` to force the Node server.

## Production: the `tryon` Edge Function

```bash
supabase secrets set HF_API_KEY_ID=... HF_API_KEY_SECRET=... --project-ref <project-ref>
supabase functions deploy tryon --project-ref <project-ref>
```

Routes (`POST`, JSON): `/try-on`, `/upload`, `/step`, same bodies and `{ url }` responses as the Node server. "Your own style" (`lookId: "custom"`) can also send `referenceUrls`: up to 3 makeup reference photos, each uploaded first with `/upload`. They go to the model after the user's photo, and the prompt copies only their makeup. `GET /health` → `{"ok":true,"configured":true}` (needs the project's anon/publishable key as `Authorization: Bearer ...` because JWT verification is on).

Every POST needs a signed-in user whose `public.has_active_subscription()` is true (checked with their own JWT), so free accounts get a 403 and can't spend AI credits. Returned urls end in `#t=<signature>`; `/step` only accepts urls issued to the same user, so pass them back unchanged. Each request must finish inside the Edge Function time limit (150 s on the free plan), so a generation stuck longer than ~2 minutes returns a 504 and the user can retry.

## Development: the Node server

1. Put `HF_API_KEY_ID` and `HF_API_KEY_SECRET` in the root `.env.local` (or `server/.env`). Both are gitignored — never commit them.
2. Start the server (port 8787 by default):
   ```bash
   npm run tryon-server
   ```
3. Start the app with `npx expo start`. Development builds find the server at your computer's IP on port 8787 automatically.

Check it's running: `curl http://localhost:8787/health` → `{"ok":true,"configured":true}`. The local server does not check subscriptions.

**Privacy:** the user's photo is sent to Higgsfield to make the preview; the app says so on the try-on screen. Result URLs expire after about 7 days, so saving to the journal downloads a copy to the device.
