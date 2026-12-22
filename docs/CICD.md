# CI/CD: staging and main

| You do | What happens |
| --- | --- |
| Open a pull request | Checks: types, lint, iOS and website bundles, every migration on an empty database |
| Push or merge to `staging` | Checks, then migrations and changed edge functions go to the **staging** Supabase project |
| Push or merge to `main` | Checks, then the same for the **live** Supabase project |
| Actions → Build iPhone app | An EAS build, optionally sent to TestFlight. Never automatic, since builds use your EAS quota |

Work on a branch → pull request into `staging` → try it → pull request from `staging` into `main`.

Deploys are skipped, with a warning, until the environment below is set up.

## Set up once

1. **Staging database:** create a second project at supabase.com, for example "baddies-staging". The first deploy builds all its tables.
   Then add its function secrets (`.env.example` lists them) and turn on the sign-in methods you need.
2. **GitHub → Settings → Environments:** make `staging` and `production`. In each, add:
   - variable `SUPABASE_PROJECT_REF`: the project's ref (from its dashboard address)
   - secret `SUPABASE_ACCESS_TOKEN`: from supabase.com → Account → Access Tokens
   - secret `EXPO_TOKEN`: from expo.dev → Account settings → Access tokens (only for app builds)
3. **Before adding production's token:** on the `production` environment, turn on **Required reviewers** and pick yourself,
   so nothing reaches the live database until you click Approve. Limit its branches to `main`.
4. **GitHub → Settings → Branches:** protect `main` so it needs a pull request with passing checks.
5. **Staging app builds:** on expo.dev, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the
   `preview` environment to the staging project. Otherwise a staging build talks to whatever is set there now.

## On hold

`tryon` and `potential` aren't deployed to production: see `HOLD` in `.github/workflows/deploy.yml`. Remove a name there to let it go live.
