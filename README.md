# New Tech Insiders by A.Insiders

Single-page Next.js dashboard that ingests RSS, Atom, and YouTube feeds into Supabase, then renders a structured, dark-mode “insider desk” UI (no multi-page routes).

## Prerequisites

- Node 20+
- A Supabase project

## Setup

1. **Environment**

   Copy `.env.example` to `.env.local` and set:

   - `NEXT_PUBLIC_SUPABASE_URL` — public project URL  
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — anon key (browser + server reads)  
   - `SUPABASE_SERVICE_ROLE_KEY` — **server-only**; required for `POST /api/ingest` to write rows  
   - `INGEST_CRON_SECRET` (optional) — if set, `POST /api/ingest` must send `Authorization: Bearer <secret>` (the in-app **Refresh feeds** button will not work unless this is unset)

   Never commit `.env.local` or the service role key.

2. **Database**

   In the Supabase SQL editor, run in order:

   - `supabase/migrations/001_init_feeds.sql`
   - `supabase/migrations/002_seed_feeds.sql`

   Tables: `feeds`, `feed_items`. RLS allows **public read**; writes are intended via the service role (ingestion).

3. **Install & run**

   ```bash
   npm install
   npm run dev
   ```

4. **First ingest**

   - With `SUPABASE_SERVICE_ROLE_KEY` set and (if used) the correct `Authorization` header, call:

     ```bash
     curl -X POST http://localhost:3000/api/ingest
     ```

   - Or use **Refresh feeds** in the header when `INGEST_CRON_SECRET` is **not** set.

## Architecture

| Piece | Role |
|--------|------|
| `src/app/page.tsx` | Server-rendered shell; loads up to 800 items + all feeds |
| `src/lib/data.ts` | Supabase read path for the dashboard |
| `src/app/api/ingest/route.ts` | Fetches feeds, normalizes items, validates images (HEAD/GET), upserts by `dedupe_key` |
| `src/lib/ingest.ts` | RSS/Atom/YouTube parsing via `rss-parser` |
| `src/components/dashboard/*` | One-page UI: filters, sections, cards, source panel, trending strip |

**Deduping:** `dedupe_key` = stable GUID when present, otherwise normalized URL (UTM-stripped).

**Images:** Thumbnails are checked at ingest time; `has_valid_image` drives the card layout so the UI never reserves a broken image slot.

## Scheduled refresh

Point your host’s cron (e.g. Vercel Cron) at `POST /api/ingest` with the bearer token if `INGEST_CRON_SECRET` is configured.

## Existing codebase note

This repo started with only `next.config.ts` and `tsconfig.json`. Everything under `src/`, `supabase/`, and `package.json` is the application implementation described above.
