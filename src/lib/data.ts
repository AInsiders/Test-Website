import { createServerSupabase } from "@/lib/supabase/server";
import type { FeedItemRow, FeedRow } from "@/types/feed";

export type FeedItemView = FeedItemRow & { source_type: string };

export type DashboardPayload = {
  configured: boolean;
  configError?: string;
  items: FeedItemView[];
  feeds: FeedRow[];
  lastGlobalFetch: string | null;
};

export async function loadDashboardData(): Promise<DashboardPayload> {
  try {
    const supabase = createServerSupabase();
    const { data: feeds, error: fErr } = await supabase
      .from("feeds")
      .select("*")
      .order("display_order", { ascending: true });

    if (fErr) {
      return {
        configured: false,
        configError: fErr.message,
        items: [],
        feeds: [],
        lastGlobalFetch: null,
      };
    }

    const { data: itemsRaw, error: iErr } = await supabase
      .from("feed_items")
      .select("*")
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(800);

    if (iErr) {
      return {
        configured: true,
        configError: iErr.message,
        items: [],
        feeds: feeds ?? [],
        lastGlobalFetch: null,
      };
    }

    const items = itemsRaw
      ? [...itemsRaw].sort((a, b) => {
          const pa = a.published_at ? new Date(a.published_at as string).getTime() : 0;
          const pb = b.published_at ? new Date(b.published_at as string).getTime() : 0;
          if (pb !== pa) return pb - pa;
          return (
            new Date(b.fetched_at as string).getTime() - new Date(a.fetched_at as string).getTime()
          );
        })
      : [];

    const feedMap = new Map<string, FeedRow>((feeds ?? []).map((f) => [f.id, f as FeedRow]));

    const merged: FeedItemView[] = items.map((row) => {
      const f = feedMap.get(row.feed_id);
      return {
        ...(row as FeedItemRow),
        source_type: f?.source_type ?? "rss",
      };
    });

    const lastGlobalFetch =
      feeds?.reduce<string | null>((acc, f) => {
        const t = f.last_fetched_at;
        if (!t) return acc;
        if (!acc || t > acc) return t;
        return acc;
      }, null) ?? null;

    return {
      configured: true,
      items: merged,
      feeds: (feeds ?? []) as FeedRow[],
      lastGlobalFetch,
    };
  } catch (e) {
    return {
      configured: false,
      configError: e instanceof Error ? e.message : "Unknown error",
      items: [],
      feeds: [],
      lastGlobalFetch: null,
    };
  }
}
