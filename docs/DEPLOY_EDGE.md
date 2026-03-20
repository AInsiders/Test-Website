# Deploy the `feed-dashboard` Edge Function

The aggregator lives at `supabase/functions/feed-dashboard/index.ts`. It reads **`public.feeds`** with the **service role** (injected as `SUPABASE_SERVICE_ROLE_KEY` in the Edge runtime). The static site only needs the **anon** key.

## GitHub Actions (recommended with GitHub Pages)

Workflow: **`.github/workflows/supabase-edge.yml`** runs when `supabase/functions/**` changes.

Add these **repository secrets** (Settings → Secrets and variables → Actions):

| Secret | Where to get it |
|--------|------------------|
| `SUPABASE_ACCESS_TOKEN` | [Account → Access Tokens](https://supabase.com/dashboard/account/tokens) |
| `SUPABASE_PROJECT_REF` | Project **Settings → General** → Reference ID (same as the subdomain before `.supabase.co`) |

You already use `SUPABASE_URL` and `SUPABASE_ANON_KEY` for the Pages workflow; the access token is **separate** and is only for CLI/API deploys.

## Supabase CLI

```bash
cd /path/to/repo
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy feed-dashboard
```

Keep **`verify_jwt` enabled** (default) and invoke with the **anon JWT** (same value as `supabaseAnonKey` in `docs/config.js`). Only disable JWT verification in the Dashboard if you fully understand the trade-offs.

## Dashboard

1. **Edge Functions → feed-dashboard → Deploy new version**  
2. Paste the contents of `supabase/functions/feed-dashboard/index.ts` (single file).

## Cursor / Supabase MCP

Generate the tool payload from the repo (prints one JSON line to stdout):

```bash
python scripts/mcp_deploy_feed_dashboard.py
```

Pass the printed JSON as the **`arguments`** parameter to the Supabase MCP **`deploy_edge_function`** tool. If your client cannot send large payloads, use the GitHub Action, CLI, or Dashboard instead.

## MCP / SQL (database)

Schema and **`feeds`** seed data are applied with Supabase MCP migrations or the SQL editor — not from checked-in `.sql` migration files in this repo.

## Verify

```bash
curl -sS \
  -H "Authorization: Bearer $SUPABASE_ANON_JWT" \
  -H "apikey: $SUPABASE_ANON_JWT" \
  "https://YOUR_PROJECT_REF.supabase.co/functions/v1/feed-dashboard" | head -c 400
```

You should see `"ok":true` and a large `items` array — **not** `"stub":true`.

## Notes

- First cold runs can take **tens of seconds** (many upstream feeds + image HEAD/GET checks).
- If Supabase times out, reduce batch sizes or per-feed item limits in `index.ts`.
