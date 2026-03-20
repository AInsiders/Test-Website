import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServiceSupabase } from "@/lib/supabase/admin";
import { fetchAndParseFeed } from "@/lib/ingest";

export const maxDuration = 300;

function authOk(req: Request): boolean {
  const secret = process.env.INGEST_CRON_SECRET;
  if (!secret) return true;
  const h = req.headers.get("authorization");
  return h === `Bearer ${secret}`;
}

export async function POST(req: Request) {
  if (!authOk(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const admin = createServiceSupabase();
  if (!admin) {
    return NextResponse.json(
      {
        ok: false,
        error: "SUPABASE_SERVICE_ROLE_KEY is required for ingestion (server-only).",
      },
      { status: 503 },
    );
  }

  const { data: feeds, error: feedsErr } = await admin.from("feeds").select("*").order("display_order");
  if (feedsErr || !feeds?.length) {
    return NextResponse.json(
      { ok: false, error: feedsErr?.message || "No feeds configured. Seed the feeds table in Supabase (SQL editor or MCP)." },
      { status: 500 },
    );
  }

  const now = new Date().toISOString();
  let inserted = 0;
  const feedResults: { id: string; source_name: string; ok: boolean; error?: string; count: number }[] = [];

  async function runFeed(feed: (typeof feeds)[number]) {
    const res = await fetchAndParseFeed(feed as never);
    const fetchedAt = new Date().toISOString();

    if (res.error) {
      await admin
        .from("feeds")
        .update({
          last_fetched_at: fetchedAt,
          last_error: res.error,
          consecutive_failures: (feed.consecutive_failures ?? 0) + 1,
        })
        .eq("id", feed.id);
      feedResults.push({
        id: feed.id,
        source_name: feed.source_name,
        ok: false,
        error: res.error,
        count: 0,
      });
      return;
    }

    const rows = res.items.map((i) => ({
      feed_id: feed.id,
      dedupe_key: i.dedupe_key,
      title: i.title,
      link: i.link,
      summary: i.summary,
      published_at: i.published_at,
      content_type: i.content_type,
      category: i.category,
      source_group: i.source_group,
      source_name: i.source_name,
      image_url: i.image_url,
      has_valid_image: i.has_valid_image,
      channel_name: i.channel_name,
      fetched_at: fetchedAt,
    }));

    if (rows.length) {
      const { error: upErr } = await admin.from("feed_items").upsert(rows, { onConflict: "dedupe_key" });
      if (upErr) {
        await admin
          .from("feeds")
          .update({
            last_fetched_at: fetchedAt,
            last_error: upErr.message,
            consecutive_failures: (feed.consecutive_failures ?? 0) + 1,
          })
          .eq("id", feed.id);
        feedResults.push({
          id: feed.id,
          source_name: feed.source_name,
          ok: false,
          error: upErr.message,
          count: 0,
        });
        return;
      }
      inserted += rows.length;
    }

    await admin
      .from("feeds")
      .update({
        last_fetched_at: fetchedAt,
        last_success_at: fetchedAt,
        last_error: null,
        consecutive_failures: 0,
      })
      .eq("id", feed.id);

    feedResults.push({
      id: feed.id,
      source_name: feed.source_name,
      ok: true,
      count: rows.length,
    });
  }

  const chunkSize = 4;
  for (let i = 0; i < feeds.length; i += chunkSize) {
    const batch = feeds.slice(i, i + chunkSize);
    await Promise.all(batch.map((f) => runFeed(f)));
  }

  revalidatePath("/");

  return NextResponse.json({
    ok: true,
    at: now,
    feeds: feedResults.length,
    itemsTouched: inserted,
    results: feedResults,
  });
}

export async function GET() {
  return NextResponse.json({
    message: "POST with optional Authorization: Bearer INGEST_CRON_SECRET to refresh feeds.",
    needsServiceRole: !process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}
