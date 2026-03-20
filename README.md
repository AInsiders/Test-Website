# New Tech Insiders by A.Insiders

This repository contains **two deployment paths**:

| Path | Entry | Backend | Best for |
|------|--------|---------|----------|
| **GitHub Pages (recommended for static hosting)** | `docs/index.html` | **Supabase Edge Function** `feed-dashboard` | Public static site; no Node server |
| **Next.js (optional)** | `src/app/page.tsx` | Next API route `POST /api/ingest` + Supabase Postgres | SSR / Vercel-style hosting |

The **GitHub Pages** build is **static only** (HTML/CSS/JS under `docs/`). It **does not** call third-party RSS URLs from the browser; it loads JSON from your **Supabase Edge Function**.

---

## GitHub Pages + Edge Function (primary)

1. **Deploy the Edge Function** from `supabase/functions/feed-dashboard/index.ts`.  
   - **CI:** push triggers **`.github/workflows/supabase-edge.yml`** when `supabase/functions/**` changes — add secrets **`SUPABASE_ACCESS_TOKEN`** and **`SUPABASE_PROJECT_REF`** (see [docs/DEPLOY_EDGE.md](docs/DEPLOY_EDGE.md)).  
   - **Manual:** Supabase CLI or Dashboard paste.  
   - The function must return real feed data (`items`, `health`, `grouped`, …). If you still see `{ "ok": true, "stub": true }`, the full implementation from this repo is not deployed yet.

2. **Configure Pages** to publish the **`docs/`** folder (or use **`.github/workflows/pages.yml`**).

3. **Supabase URL + anon key for the static site:** the Pages workflow writes **`docs/config.js`** from Actions secrets **`SUPABASE_URL`** and **`SUPABASE_ANON_KEY`**. For local preview, copy `docs/config.example.js` → **`docs/config.js`** and set `supabaseUrl`, `supabaseAnonKey` (legacy **anon JWT** when `verify_jwt` is enabled), and `edgeFunctionName`.

4. Open the published site; use **Refresh data** to pull from the Edge Function.

Details: [docs/GITHUB_PAGES.md](docs/GITHUB_PAGES.md).

### Supabase MCP (Cursor)

Use the Supabase MCP server to inspect the project and apply schema changes **without** committing `.sql` files locally. Applied migrations in the hosted project include:

- `init_feeds_schema` — `feeds`, `feed_items`, indexes, RLS (public read)
- `seed_feeds_catalog` — full feed URL catalog (44 sources)

Tools such as `list_tables`, `execute_sql`, `apply_migration`, `list_edge_functions`, and `deploy_edge_function` connect to the linked Supabase project.

---

## Next.js path (legacy / optional)

Requires Node 20+, `.env.local` per `.env.example`, a **Supabase Postgres** project with `feeds` + `feed_items` tables and seeded `feeds` rows (schema is applied via **Supabase Dashboard / MCP**, not SQL files in this repo), and `POST /api/ingest` for ingestion (service role on the server).

```bash
npm install
npm run dev
```

Architecture tables for the Next app live in the Git history of this README if you need them; the live **GitHub Pages** product does **not** depend on Next.

---

## Security

- Never commit **service role** keys or `config.js` with real credentials.
- The static site only uses the **anon** (JWT) key in `Authorization` + `apikey` headers against your project.
