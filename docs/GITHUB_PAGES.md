# GitHub Pages deployment

## Repository settings

1. **Settings → Pages → Build and deployment**
   - Source: **GitHub Actions** (workflow `Deploy GitHub Pages` publishes the compiled site from the repo root), **or**
   - Source: **Deploy from a branch** → Branch `main` / `master` → Folder **`/`**.

2. Ensure **`.nojekyll`** exists in the published artifact so static assets are not processed by Jekyll.

## Site entry

The live homepage is **`index.html`** in the published root. Asset paths are **relative** (`./assets/...`, `./config.js`) so they resolve correctly for both:

- Project Pages: `https://<user>.github.io/<repo>/`
- User/org root Pages: copy `docs/*` to publishing root if you do not use `/docs`.

## Supabase client configuration

The workflow **Deploy GitHub Pages** writes `config.js` at build time from **Actions secrets**:

| Secret | Purpose |
|--------|---------|
| `SUPABASE_URL` | Same as project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_ANON_KEY` | Legacy **anon JWT** from **Project Settings → API** (required while `verify_jwt` is enabled on the Edge Function) |

For **Edge Function** deploys from CI, add **`SUPABASE_ACCESS_TOKEN`** and **`SUPABASE_PROJECT_REF`** — see `docs/DEPLOY_EDGE.md`.

Local preview: copy `config.example.js` → **`config.js`** next to `index.html` and fill in the same fields. Do **not** commit real keys; `config.js` is in `.gitignore`.

## Edge Function

The browser calls:

`GET {supabaseUrl}/functions/v1/feed-dashboard`

with headers:

- `Authorization: Bearer <anon JWT>`
- `apikey: <anon JWT>`

The function must return JSON shaped like:

- `ok`, `generated_at`, `meta`, `health[]`, `items[]`, `grouped{...}`

Deploy from `supabase/functions/feed-dashboard/index.ts` using the Supabase CLI or Dashboard. If you still see `{ "ok": true, "stub": true }`, the placeholder build is live — redeploy the full source from this repository.

## CORS

The Edge Function sets permissive CORS headers for browser calls from GitHub Pages origins.
