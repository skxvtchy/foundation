#!/usr/bin/env bash
# Saves a Higgsfield API key to .env.local (local try-on server) and Supabase secrets (live app).
# The key is typed hidden and never printed, logged or put on a command line.
set -euo pipefail
cd "$(dirname "$0")/.."

git check-ignore -q .env.local || { echo "Stopping: .env.local isn't gitignored."; exit 1; }

echo "Paste your Higgsfield key as key-id:key-secret (the HF_CREDENTIALS value). Typing is hidden."
read -rs -p "Key: " HF_CREDENTIALS_INPUT; echo
export HF_CREDENTIALS_INPUT
[[ "$HF_CREDENTIALS_INPUT" == *:* ]] || { echo "That doesn't look like key-id:key-secret."; exit 1; }

echo "Checking the key with Higgsfield (free request, no credits)…"
python3 - <<'PY'
import json, os, sys, urllib.request, urllib.error
kid, secret = os.environ['HF_CREDENTIALS_INPUT'].strip().split(':', 1)
req = urllib.request.Request('https://api.higgsfield.ai/files/generate-upload-url',
    data=b'{"content_type":"image/jpeg"}', method='POST',
    headers={'Authorization': f'Key {kid}:{secret}', 'Content-Type': 'application/json'})
try:
    urllib.request.urlopen(req, timeout=20)
except urllib.error.HTTPError as e:
    sys.exit(f'Higgsfield rejected the key ({e.code}). Nothing was saved.')
print('Higgsfield accepted the key.')
PY

python3 - <<'PY'
import os
kid, secret = os.environ['HF_CREDENTIALS_INPUT'].strip().split(':', 1)
lines = open('.env.local').read().splitlines() if os.path.exists('.env.local') else []
keep = [l for l in lines if not l.startswith(('HF_API_KEY_ID=', 'HF_API_KEY_SECRET=', 'HF_CREDENTIALS='))]
keep += [f'HF_API_KEY_ID={kid}', f'HF_API_KEY_SECRET={secret}']
open('.env.local', 'w').write('\n'.join(keep) + '\n')
tmp = os.environ.get('TMPDIR', '/tmp').rstrip('/') + '/hf-secrets.env'
fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
os.write(fd, f'HF_API_KEY_ID={kid}\nHF_API_KEY_SECRET={secret}\n'.encode()); os.close(fd)
print('Saved to .env.local.')
PY
unset HF_CREDENTIALS_INPUT

TMPFILE="${TMPDIR:-/tmp}"; TMPFILE="${TMPFILE%/}/hf-secrets.env"
trap 'rm -f "$TMPFILE"' EXIT
echo "Saving to Supabase (answer Yes when asked)…"
supabase secrets set --env-file "$TMPFILE"
echo "Done. Restart the local try-on server if it's running (npm run tryon-server)."
