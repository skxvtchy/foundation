# AI try-on setup (Higgsfield)

The app never holds API keys. It sends the selfie to `server/tryon-server.mjs`, which uploads it to Higgsfield, runs the edit model and returns the result URL.

1. Get an API key ID and secret from the Higgsfield console.
2. Create the server env file:
   ```bash
   cp server/.env.example server/.env
   ```
   Fill in `HF_API_KEY_ID` and `HF_API_KEY_SECRET`. `server/.env` is gitignored — never commit it.
3. Start the server (port 8787 by default):
   ```bash
   npm run tryon-server
   ```
4. Start the app with `npx expo start`. In development the app finds the server at your computer's IP on port 8787 automatically.

For a deployed server, set `EXPO_PUBLIC_TRYON_URL` to its URL when building the app.

Check it's running: `curl http://localhost:8787/health` → `{"ok":true,"configured":true}`.

**Privacy:** the user's photo is sent to Higgsfield to make the preview; the app says so on the try-on screen. Result URLs expire after about 7 days, so saving to the journal downloads a copy to the device.
