import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { XMLParser } from "npm:fast-xml-parser@4.5.0";

type SourceType = "rss" | "atom" | "youtube";
type SourceGroup = "ai_news" | "ai_research" | "ai_product" | "ai_youtube" | "ai_policy";
type ContentType = "article" | "research" | "product" | "video";

type FeedDef = {
  url: string;
  source_name: string;
  category: string;
  source_group: SourceGroup;
  source_type: SourceType;
};

const ALLOWED_GROUPS: SourceGroup[] = ["ai_news", "ai_research", "ai_policy", "ai_product", "ai_youtube"];
const ALLOWED_TYPES: SourceType[] = ["rss", "atom", "youtube"];

function parseFeedRow(r: Record<string, unknown>): FeedDef | null {
  const url = String(r.url ?? "").trim();
  const source_name = String(r.source_name ?? "").trim();
  const category = String(r.category ?? "ai").trim() || "ai";
  const sg = String(r.source_group ?? "");
  const st = String(r.source_type ?? "");
  if (!url || !source_name) return null;
  if (!ALLOWED_GROUPS.includes(sg as SourceGroup)) return null;
  if (!ALLOWED_TYPES.includes(st as SourceType)) return null;
  return {
    url,
    source_name,
    category,
    source_group: sg as SourceGroup,
    source_type: st as SourceType,
  };
}

/** Load `public.feeds` (GitHub Pages + Edge use this as the single source of truth). */
async function resolveFeeds(): Promise<{ feeds: FeedDef[]; source: "database" | "error" }> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    return { feeds: [], source: "error" };
  }
  try {
    const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await sb
      .from("feeds")
      .select("url,source_name,category,source_group,source_type,display_order")
      .order("display_order", { ascending: true });
    if (error) {
      console.error("feeds select error", error.message);
      return { feeds: [], source: "error" };
    }
    const out: FeedDef[] = [];
    for (const row of data ?? []) {
      const p = parseFeedRow(row as Record<string, unknown>);
      if (p) out.push(p);
    }
    return { feeds: out, source: "database" };
  } catch (e) {
    console.error("resolveFeeds", e);
    return { feeds: [], source: "error" };
  }
}

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  trimValues: true,
});

function contentTypeForGroup(g: SourceGroup): ContentType {
  if (g === "ai_research") return "research";
  if (g === "ai_product") return "product";
  if (g === "ai_youtube") return "video";
  if (g === "ai_policy") return "article";
  return "article";
}

function textVal(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o["#text"] === "string") return o["#text"].trim();
  }
  return String(v).trim();
}

function findThumbnailDeep(o: unknown, depth = 0): string | null {
  if (depth > 12 || o == null) return null;
  if (typeof o === "string") {
    if (/^https?:\/\/.+\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(o)) return o;
    return null;
  }
  if (Array.isArray(o)) {
    for (const x of o) {
      const t = findThumbnailDeep(x, depth + 1);
      if (t) return t;
    }
    return null;
  }
  if (typeof o === "object") {
    const obj = o as Record<string, unknown>;
    for (const [k, v] of Object.entries(obj)) {
      const kl = k.toLowerCase();
      if (kl.includes("thumbnail") || kl === "enclosure") {
        if (v && typeof v === "object") {
          const u = (v as Record<string, string>)["@_url"];
          if (typeof u === "string" && u.startsWith("http")) return u;
        }
      }
      const t = findThumbnailDeep(v, depth + 1);
      if (t) return t;
    }
  }
  return null;
}

function thumbFromXmlSnippet(snippet: string): string | null {
  const m = snippet.match(/<media:thumbnail[^>]*\burl=["']([^"']+)["']/i);
  if (m?.[1]?.startsWith("http")) return m[1];
  const m2 = snippet.match(/url=["'](https?:\/\/[^"']+)["'][^>]*\/?>\s*<\/media:thumbnail>/i);
  if (m2?.[1]) return m2[1];
  return null;
}

function stripHtml(s: string, max = 400): string {
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function normalizeUrlForDedupe(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = "";
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid"]) {
      u.searchParams.delete(k);
    }
    let path = u.pathname.replace(/\/+$/, "");
    if (path === "") path = "/";
    u.pathname = path;
    return u.href.toLowerCase();
  } catch {
    return raw.trim().toLowerCase();
  }
}

function dedupeKey(link: string, guid?: string): string {
  const g = guid?.trim();
  if (g && g.length > 8 && !g.startsWith("http")) return `guid:${g}`;
  return `url:${normalizeUrlForDedupe(link)}`;
}

function parseDates(...vals: unknown[]): string | null {
  for (const v of vals) {
    const s = typeof v === "string" ? v.trim() : textVal(v);
    if (!s) continue;
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return null;
}

type RawItem = {
  title?: unknown;
  link?: unknown;
  guid?: unknown;
  id?: unknown;
  pubDate?: unknown;
  updated?: unknown;
  published?: unknown;
  summary?: unknown;
  content?: unknown;
  "content:encoded"?: unknown;
};

function extractRssItems(parsed: Record<string, unknown>): RawItem[] {
  const channel = parsed.rss as Record<string, unknown> | undefined;
  const ch = channel?.channel as Record<string, unknown> | undefined;
  if (!ch?.item) return [];
  const items = ch.item;
  return Array.isArray(items) ? (items as RawItem[]) : [items as RawItem];
}

function extractAtomEntries(parsed: Record<string, unknown>): RawItem[] {
  const feed = parsed.feed as Record<string, unknown> | undefined;
  if (!feed?.entry) return [];
  const e = feed.entry;
  return Array.isArray(e) ? (e as RawItem[]) : [e as RawItem];
}

function atomLink(entry: RawItem): string {
  const link = entry.link as unknown;
  if (typeof link === "string") return link;
  if (Array.isArray(link)) {
    for (const l of link) {
      if (l && typeof l === "object") {
        const o = l as Record<string, string>;
        if (o["@_rel"] === "alternate" && o["@_href"]) return o["@_href"];
      }
    }
    const first = link[0] as Record<string, string> | undefined;
    if (first?.["@_href"]) return first["@_href"];
  }
  if (link && typeof link === "object") {
    const o = link as Record<string, string>;
    if (o["@_href"]) return o["@_href"];
  }
  return "";
}

function itemSummary(it: RawItem): string | null {
  const raw =
    textVal(it.summary) ||
    textVal(it.content) ||
    textVal(it["content:encoded"]) ||
    "";
  if (!raw) return null;
  const t = stripHtml(raw, 420);
  return t || null;
}

async function validateImageUrl(url: string): Promise<boolean> {
  if (!/^https?:\/\//i.test(url)) return false;
  const ac = new AbortController();
  const tid = setTimeout(() => ac.abort(), 4500);
  try {
    const head = await fetch(url, {
      method: "HEAD",
      signal: ac.signal,
      redirect: "follow",
      headers: { Accept: "image/*" },
    });
    if (head.ok) {
      const ct = (head.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (ct.startsWith("image/")) return true;
    }
    const get = await fetch(url, {
      method: "GET",
      signal: ac.signal,
      redirect: "follow",
      headers: { Accept: "image/*", Range: "bytes=0-1024" },
    });
    const ct2 = (get.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    return get.ok && ct2.startsWith("image/");
  } catch {
    return false;
  } finally {
    clearTimeout(tid);
  }
}

async function mapPool<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

type NormalizedItem = {
  dedupe_key: string;
  title: string;
  link: string;
  summary: string | null;
  published_at: string | null;
  content_type: ContentType;
  category: string;
  source_group: SourceGroup;
  source_name: string;
  source_type: SourceType;
  feed_url: string;
  image_url: string | null;
  has_valid_image: boolean;
  channel_name: string | null;
};

type FeedHealth = {
  feed_url: string;
  source_name: string;
  source_group: SourceGroup;
  source_type: SourceType;
  ok: boolean;
  error?: string;
  item_count: number;
  fetched_at: string;
};

async function fetchFeedXml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "NewTechInsiders/1.0",
      Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
    },
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.text();
}

function parseItemsFromXml(
  parsed: Record<string, unknown>,
  isAtom: boolean,
  feed: FeedDef,
  channelTitle: string | null,
): Omit<NormalizedItem, "image_url" | "has_valid_image">[] {
  const rawItems: RawItem[] = isAtom ? extractAtomEntries(parsed) : extractRssItems(parsed);
  const content_type = contentTypeForGroup(feed.source_group);
  const channel_name = feed.source_type === "youtube" ? channelTitle || feed.source_name : null;

  const out: Omit<NormalizedItem, "image_url" | "has_valid_image">[] = [];
  for (const it of rawItems.slice(0, 28)) {
    const title = textVal(it.title) || "Untitled";
    const link = isAtom ? atomLink(it) : textVal(it.link);
    if (!link) continue;
    const guid = textVal(it.guid) || textVal(it.id) || undefined;
    const published_at = isAtom
      ? parseDates(it.updated, it.published)
      : parseDates(it.pubDate, (it as Record<string, unknown>)["updated"], (it as Record<string, unknown>)["published"]);
    const summary = itemSummary(it);
    out.push({
      dedupe_key: dedupeKey(link, guid),
      title,
      link,
      summary,
      published_at,
      content_type,
      category: feed.category,
      source_group: feed.source_group,
      source_name: feed.source_name,
      source_type: feed.source_type,
      feed_url: feed.url,
      channel_name,
    });
  }
  return out;
}

function channelTitleFromXml(xml: string, isAtom: boolean, parsed: Record<string, unknown>): string | null {
  if (isAtom) {
    const feed = parsed.feed as Record<string, unknown> | undefined;
    return textVal(feed?.title) || null;
  }
  const channel = (parsed.rss as Record<string, unknown> | undefined)?.channel as Record<string, unknown> | undefined;
  return textVal(channel?.title) || null;
}

function splitXmlRecords(xml: string, isAtom: boolean): string[] {
  const re = isAtom ? /<entry\b[\s\S]*?<\/entry>/gi : /<item\b[\s\S]*?<\/item>/gi;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) out.push(m[0]);
  return out;
}

async function ingestOneFeed(feed: FeedDef): Promise<{ health: FeedHealth; items: NormalizedItem[] }> {
  const fetched_at = new Date().toISOString();
  try {
    const xml = await fetchFeedXml(feed.url);
    const parsed = xmlParser.parse(xml) as Record<string, unknown>;
    const isAtom = typeof parsed.feed === "object";
    const channelTitle = channelTitleFromXml(xml, isAtom, parsed);
    const base = parseItemsFromXml(parsed, isAtom, feed, channelTitle);
    const snippets = splitXmlRecords(xml, isAtom);

    const withThumb = base.map((b, idx) => {
      const snippet = snippets[idx] ?? "";
      const fromRegex = thumbFromXmlSnippet(snippet);
      const parsedItem = rawItemAt(parsed, isAtom, idx);
      const fromDeep = findThumbnailDeep(parsedItem);
      const candidate = fromRegex || fromDeep;
      return { ...b, _candidate: candidate, _checkThumb: idx < 10 };
    });

    const validated = await mapPool(withThumb, 5, async (row) => {
      const c = row._candidate as string | null | undefined;
      const check = row._checkThumb as boolean;
      if (!c || !c.startsWith("http") || !check) {
        return { ...stripTemp(row), image_url: null as string | null, has_valid_image: false };
      }
      const ok = await validateImageUrl(c);
      return {
        ...stripTemp(row),
        image_url: ok ? c : null,
        has_valid_image: ok,
      };
    });

    const items = validated as NormalizedItem[];

    return {
      health: {
        feed_url: feed.url,
        source_name: feed.source_name,
        source_group: feed.source_group,
        source_type: feed.source_type,
        ok: true,
        item_count: items.length,
        fetched_at,
      },
      items,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    return {
      health: {
        feed_url: feed.url,
        source_name: feed.source_name,
        source_group: feed.source_group,
        source_type: feed.source_type,
        ok: false,
        error: msg,
        item_count: 0,
        fetched_at,
      },
      items: [],
    };
  }
}

function stripTemp<T extends Record<string, unknown>>(row: T): Omit<T, "_candidate" | "_checkThumb"> {
  const { _candidate: _c, _checkThumb: _t, ...rest } = row;
  return rest as Omit<T, "_candidate" | "_checkThumb">;
}

function rawItemAt(parsed: Record<string, unknown>, isAtom: boolean, index: number): unknown {
  try {
    if (isAtom) {
      const feed = parsed.feed as Record<string, unknown>;
      const e = feed?.entry;
      if (Array.isArray(e)) return e[index];
      return index === 0 ? e : null;
    }
    const ch = (parsed.rss as Record<string, unknown>)?.channel as Record<string, unknown>;
    const it = ch?.item;
    if (Array.isArray(it)) return it[index];
    return index === 0 ? it : null;
  } catch {
    return null;
  }
}

function dedupeItems(items: NormalizedItem[]): NormalizedItem[] {
  const map = new Map<string, NormalizedItem>();
  for (const it of items) {
    const prev = map.get(it.dedupe_key);
    if (!prev) {
      map.set(it.dedupe_key, it);
      continue;
    }
    const ta = prev.published_at ? new Date(prev.published_at).getTime() : 0;
    const tb = it.published_at ? new Date(it.published_at).getTime() : 0;
    if (tb >= ta) map.set(it.dedupe_key, it);
  }
  return [...map.values()];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "GET" && req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { feeds, source: feedSource } = await resolveFeeds();
    if (!feeds.length) {
      return new Response(
        JSON.stringify({
          ok: false,
          error:
            feedSource === "error"
              ? "Could not load feeds from database. Ensure public.feeds is seeded and SUPABASE_SERVICE_ROLE_KEY is available to the Edge Function."
              : "No valid feeds in public.feeds. Seed the feeds table in Supabase.",
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const batchSize = 5;
    const allHealth: FeedHealth[] = [];
    const allItems: NormalizedItem[] = [];

    for (let i = 0; i < feeds.length; i += batchSize) {
      const batch = feeds.slice(i, i + batchSize);
      const results = await Promise.all(batch.map((f) => ingestOneFeed(f)));
      for (const r of results) {
        allHealth.push(r.health);
        allItems.push(...r.items);
      }
    }

    const items = dedupeItems(allItems).sort((a, b) => {
      const ta = a.published_at ? new Date(a.published_at).getTime() : 0;
      const tb = b.published_at ? new Date(b.published_at).getTime() : 0;
      return tb - ta;
    });

    const grouped: Record<string, NormalizedItem[]> = {
      ai_news: [],
      ai_research: [],
      ai_product: [],
      ai_youtube: [],
      ai_policy: [],
    };
    for (const it of items) {
      grouped[it.source_group]?.push(it);
    }

    const body = {
      ok: true,
      generated_at: new Date().toISOString(),
      meta: {
        source_count: feeds.length,
        item_count: items.length,
        healthy_feeds: allHealth.filter((h) => h.ok).length,
        feed_catalog: feedSource,
      },
      health: allHealth,
      items,
      grouped,
    };

    return new Response(JSON.stringify(body), {
      headers: { ...corsHeaders, "Content-Type": "application/json", Connection: "keep-alive" },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    return new Response(JSON.stringify({ ok: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
