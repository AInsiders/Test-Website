import Parser from "rss-parser";
import type { FeedRow } from "@/types/feed";
import type { ContentType } from "@/types/feed";
import { dedupeKeyFromItem } from "@/lib/normalize-url";
import { extractThumbnailUrl } from "@/lib/extract-thumbnail";
import { stripHtml } from "@/lib/strip-html";
import { validateImageUrl } from "@/lib/validate-image";

const parser = new Parser({
  timeout: 20000,
  headers: {
    "User-Agent": "NewTechInsiders/1.0 (+https://newtechinsiders.local)",
    Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
  },
  customFields: {
    item: ["media:thumbnail", "media:group", "media:content", "content:encoded"],
  },
});

function contentTypeForFeed(feed: FeedRow): ContentType {
  switch (feed.source_group) {
    case "ai_research":
      return "research";
    case "ai_product":
      return "product";
    case "ai_youtube":
      return "video";
    case "ai_policy":
      return "article";
    default:
      return "article";
  }
}

function parseDate(iso?: string, pub?: string): string | null {
  for (const s of [iso, pub]) {
    if (!s) continue;
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return null;
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return out;
}

export type ParsedFeedItem = {
  dedupe_key: string;
  title: string;
  link: string;
  summary: string | null;
  published_at: string | null;
  content_type: ContentType;
  category: string;
  source_group: string;
  source_name: string;
  image_url: string | null;
  has_valid_image: boolean;
  channel_name: string | null;
};

export async function fetchAndParseFeed(feed: FeedRow): Promise<{
  items: ParsedFeedItem[];
  error?: string;
}> {
  try {
    const parsed = await parser.parseURL(feed.url);
    const content_type = contentTypeForFeed(feed);
    const channel =
      feed.source_type === "youtube"
        ? (parsed.title || feed.source_name)
        : null;

    const raw = (parsed.items || []).slice(0, 60).map((item) => {
      const link = item.link || item.guid;
      if (!link) return null;
      const title = (item.title || "Untitled").trim();
      const summaryRaw = item.contentSnippet || item.summary || item.content || "";
      const summary = summaryRaw ? stripHtml(String(summaryRaw), 420) : null;
      const published_at = parseDate(item.isoDate, item.pubDate);

      const thumb = extractThumbnailUrl(item);
      const dedupe_key = dedupeKeyFromItem(String(link), item.guid ? String(item.guid) : undefined);

      return {
        dedupe_key,
        title,
        link: String(link),
        summary,
        published_at,
        content_type,
        category: feed.category,
        source_group: feed.source_group,
        source_name: feed.source_name,
        image_url: thumb,
        has_valid_image: false as boolean,
        channel_name: channel,
      };
    });

    const filtered = raw.filter(Boolean) as ParsedFeedItem[];

    const validated = await mapWithConcurrency(filtered, 6, async (row) => {
      if (!row.image_url) return { ...row, has_valid_image: false, image_url: null };
      const ok = await validateImageUrl(row.image_url);
      return {
        ...row,
        has_valid_image: ok,
        image_url: ok ? row.image_url : null,
      };
    });

    return { items: validated };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown parse error";
    return { items: [], error: msg };
  }
}
