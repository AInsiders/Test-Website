"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import type { DashboardPayload, FeedItemView } from "@/lib/data";
import type { FeedRow } from "@/types/feed";
import { FUTURE_CATEGORY_META, SOURCE_GROUP_LABELS, type SourceGroup } from "@/types/feed";
import { FeedCard } from "./feed-card";
import { SectionHeader } from "./section-header";

type SourceTypeFilter = "all" | "rss" | "atom" | "youtube";
type ContentFilter = "all" | "articles" | "videos";
type CategoryFilter = "all" | "ai";
type SortMode = "newest" | "source";

function sortItems(items: FeedItemView[], mode: SortMode) {
  const copy = [...items];
  copy.sort((a, b) => {
    if (mode === "source") {
      const s = a.source_name.localeCompare(b.source_name);
      if (s !== 0) return s;
    }
    const ta = a.published_at ? new Date(a.published_at).getTime() : 0;
    const tb = b.published_at ? new Date(b.published_at).getTime() : 0;
    return tb - ta;
  });
  return copy;
}

function matchesSearch(item: FeedItemView, q: string) {
  if (!q.trim()) return true;
  const n = q.toLowerCase();
  return (
    item.title.toLowerCase().includes(n) ||
    (item.summary?.toLowerCase().includes(n) ?? false) ||
    item.source_name.toLowerCase().includes(n) ||
    (item.channel_name?.toLowerCase().includes(n) ?? false)
  );
}

export function DashboardClient({
  initial,
}: {
  initial: DashboardPayload;
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [sourceType, setSourceType] = useState<SourceTypeFilter>("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [content, setContent] = useState<ContentFilter>("all");
  const [sort, setSort] = useState<SortMode>("newest");
  const [sourcePick, setSourcePick] = useState<string>("all");
  const [pending, startTransition] = useTransition();
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);

  const base = initial.items;

  const filtered = useMemo(() => {
    let rows = base;
    if (category === "ai") rows = rows.filter((i) => i.category === "ai");
    if (sourceType !== "all") rows = rows.filter((i) => i.source_type === sourceType);
    if (content === "articles") rows = rows.filter((i) => i.content_type !== "video");
    if (content === "videos") rows = rows.filter((i) => i.content_type === "video");
    if (sourcePick !== "all") rows = rows.filter((i) => i.source_name === sourcePick);
    rows = rows.filter((i) => matchesSearch(i, deferredSearch));
    return sortItems(rows, sort);
  }, [base, category, content, deferredSearch, sort, sourcePick, sourceType]);

  const featured = useMemo(() => {
    const pool = base.filter(
      (i) =>
        (i.source_group === "ai_news" || i.source_group === "ai_research" || i.source_group === "ai_policy") &&
        i.content_type !== "video",
    );
    return sortItems(pool, "newest").slice(0, 6);
  }, [base]);

  const byGroup = (g: SourceGroup) => sortItems(filtered.filter((i) => i.source_group === g), sort);

  const latestVideos = useMemo(
    () => sortItems(base.filter((i) => i.content_type === "video"), "newest").slice(0, 14),
    [base],
  );

  const latestArticles = useMemo(
    () => sortItems(base.filter((i) => i.content_type !== "video"), "newest").slice(0, 18),
    [base],
  );

  const trending = useMemo(() => sortItems([...base], "newest").slice(0, 40), [base]);

  const sourceOptions = useMemo(() => {
    const s = new Set<string>();
    base.forEach((i) => s.add(i.source_name));
    return ["all", ...[...s].sort((a, b) => a.localeCompare(b))];
  }, [base]);

  const health = useMemo(() => summarizeHealth(initial.feeds), [initial.feeds]);

  async function onRefresh() {
    setRefreshMsg(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/ingest", { method: "POST" });
        const j = await res.json();
        if (!res.ok) {
          if (res.status === 401) {
            setRefreshMsg(
              "Ingest is protected (INGEST_CRON_SECRET). Call POST /api/ingest with Authorization: Bearer … from a secure job, or unset the secret in development.",
            );
            return;
          }
          setRefreshMsg(j.error || "Refresh failed");
          return;
        }
        setRefreshMsg(`Updated ${j.itemsTouched ?? 0} items across ${j.feeds ?? 0} feeds. Reloading…`);
        window.setTimeout(() => window.location.reload(), 600);
      } catch {
        setRefreshMsg("Network error while refreshing.");
      }
    });
  }

  const lastUpdated =
    initial.lastGlobalFetch &&
    (() => {
      try {
        return formatDistanceToNowStrict(new Date(initial.lastGlobalFetch), { addSuffix: true });
      } catch {
        return null;
      }
    })();

  if (!initial.configured && initial.configError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-2xl font-semibold text-white">Configuration required</h1>
        <p className="mt-3 text-muted">{initial.configError}</p>
        <p className="mt-4 text-sm text-muted-soft">
          Add <code className="font-mono text-accent">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono text-accent">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
          <code className="font-mono">.env.local</code>, then apply SQL in{" "}
          Supabase (SQL editor or MCP).
        </p>
      </div>
    );
  }

  return (
    <div className="relative">
      <header className="border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-8 px-4 py-10 md:px-8 lg:px-12">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-accent">A.Insiders</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white md:text-4xl lg:text-5xl">
                New Tech Insiders
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted md:text-base">
                A single-page intelligence desk for AI and adjacent emerging tech — structured sources, premium
                layout, zero noise.
              </p>
            </div>
            <div className="flex flex-col items-start gap-2 text-sm text-muted lg:items-end">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/[0.06] px-3 py-1 text-xs font-mono text-zinc-300 ring-1 ring-white/10">
                  {pending ? "Refreshing…" : lastUpdated ? `Last ingest ${lastUpdated}` : "Not ingested yet"}
                </span>
                <button
                  type="button"
                  onClick={() => onRefresh()}
                  disabled={pending}
                  className="rounded-full bg-accent px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-ink-950 transition hover:bg-teal-200 disabled:opacity-50"
                >
                  Refresh feeds
                </button>
              </div>
              {refreshMsg ? <p className="max-w-md text-right text-xs text-amber-200/90">{refreshMsg}</p> : null}
            </div>
          </div>

          <div className="sticky top-0 z-30 -mx-4 border-y border-white/[0.06] bg-ink-950/90 px-4 py-4 backdrop-blur-xl md:-mx-8 md:px-8 lg:-mx-12 lg:px-12">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-md">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">⌕</span>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search titles, sources, summaries…"
                  className="w-full rounded-xl border border-white/[0.08] bg-ink-900/80 py-2.5 pl-9 pr-3 text-sm text-zinc-100 outline-none ring-accent/0 transition placeholder:text-muted-soft focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <FilterSelect
                  label="Source type"
                  value={sourceType}
                  onChange={(v) => setSourceType(v as SourceTypeFilter)}
                  options={[
                    { v: "all", t: "All types" },
                    { v: "rss", t: "RSS" },
                    { v: "atom", t: "Atom" },
                    { v: "youtube", t: "YouTube" },
                  ]}
                />
                <FilterSelect
                  label="Category"
                  value={category}
                  onChange={(v) => setCategory(v as CategoryFilter)}
                  options={[
                    { v: "all", t: "All categories" },
                    { v: "ai", t: "AI (all active lanes)" },
                  ]}
                />
                <FilterSelect
                  label="Content"
                  value={content}
                  onChange={(v) => setContent(v as ContentFilter)}
                  options={[
                    { v: "all", t: "All content" },
                    { v: "articles", t: "Articles & research" },
                    { v: "videos", t: "Videos only" },
                  ]}
                />
                <FilterSelect
                  label="Sort"
                  value={sort}
                  onChange={(v) => setSort(v as SortMode)}
                  options={[
                    { v: "newest", t: "Newest" },
                    { v: "source", t: "By source" },
                  ]}
                />
                <FilterSelect
                  label="Source"
                  value={sourcePick}
                  onChange={(v) => setSourcePick(v)}
                  options={sourceOptions.map((s) => ({ v: s, t: s === "all" ? "All sources" : s }))}
                />
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-soft">
              Showing <span className="font-mono text-zinc-300">{filtered.length}</span> of{" "}
              <span className="font-mono text-zinc-300">{base.length}</span> loaded items (client-side filters).
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-20 px-4 py-16 md:px-8 lg:space-y-24 lg:px-12">
        {initial.configError ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
            Partial load issue: {initial.configError}
          </div>
        ) : null}

        {base.length === 0 ? (
          <EmptyIngest />
        ) : null}

        <section id="hero">
          <SectionHeader
            kicker="Top of the stack"
            title="Hero — top AI stories"
            description="Newest high-signal items from AI news and research sources. These rotate automatically as feeds refresh."
          />
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {(featured.length ? featured : sortItems(base, "newest").slice(0, 6)).map((item) => (
              <FeedCard key={item.id} item={item} />
            ))}
          </div>
        </section>

        <section id="ai-core" className="scroll-mt-28 rounded-3xl border border-white/[0.07] bg-ink-900/35 p-6 md:p-10">
          <SectionHeader
            kicker="AI core"
            title="AI intelligence — grouped by mission"
            description="News, research, products, and video channels stay in separate lanes so you can scan with intent."
          />
          <div className="space-y-16">
            {(["ai_news", "ai_research", "ai_product", "ai_youtube"] as SourceGroup[]).map((key) => {
              const meta = SOURCE_GROUP_LABELS[key];
              const groupItems = byGroup(key);
              return (
                <div key={key}>
                  <div className="mb-5 flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
                    <div>
                      <h3 className="text-xl font-semibold text-white">{meta.title}</h3>
                      <p className="text-sm text-muted">{meta.description}</p>
                    </div>
                    <span className="font-mono text-xs text-muted-soft">{groupItems.length} visible</span>
                  </div>
                  {groupItems.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-white/15 bg-ink-950/40 px-4 py-10 text-center text-sm text-muted">
                      No items match your current filters for this group.
                    </p>
                  ) : (
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                      {groupItems.slice(0, 12).map((item) => (
                        <FeedCard key={item.id} item={item} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section id="future">
          <SectionHeader
            kicker="Roadmap"
            title="Adjacent tech — coming online"
            description="Placeholder lanes reserved for biotech, defense, robotics, cyber, silicon, and space — ready for feeds when you wire them in."
          />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {FUTURE_CATEGORY_META.map((c) => (
              <div
                key={c.id}
                className="flex min-h-[200px] flex-col justify-between rounded-2xl border border-dashed border-white/15 bg-ink-950/40 p-6"
              >
                <div>
                  <h3 className="text-lg font-semibold text-zinc-200">{c.title}</h3>
                  <p className="mt-2 text-sm text-muted">{c.description}</p>
                </div>
                <p className="mt-6 text-xs font-mono uppercase tracking-widest text-muted-soft">Awaiting feeds</p>
              </div>
            ))}
          </div>
        </section>

        <section id="videos">
          <SectionHeader
            kicker="YouTube"
            title="Latest videos"
            description="Thumbnails only when validated at ingest time — no broken media shells."
          />
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {latestVideos.map((item) => (
              <FeedCard key={`v-${item.id}`} item={item} />
            ))}
          </div>
        </section>

        <section id="articles">
          <SectionHeader
            kicker="RSS / Atom"
            title="Latest articles & research"
            description="Editorial and technical writing, normalized into one scanning grid."
          />
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {latestArticles.map((item) => (
              <FeedCard key={`a-${item.id}`} item={item} />
            ))}
          </div>
        </section>

        <section id="sources">
          <SectionHeader
            kicker="Transparency"
            title="Source groups & feed categories"
            description="Every lane maps to a tracked feed with health metadata from the last ingestion run."
          />
          <SourcePanel feeds={initial.feeds} />
        </section>

        <section id="trending">
          <SectionHeader
            kicker="Pulse"
            title="Trending / newest strip"
            description="Ultra-compact stream for speed scanning — same data model, tighter presentation."
          />
          <TrendingStrip items={trending} />
        </section>
      </main>

      <footer className="border-t border-white/[0.08] bg-ink-950/90">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-4 py-12 md:flex-row md:items-center md:justify-between md:px-8 lg:px-12">
          <div>
            <p className="text-sm font-semibold text-white">New Tech Insiders by A.Insiders</p>
            <p className="mt-1 text-xs text-muted">Single-page dashboard · Supabase-backed ingestion</p>
          </div>
          <div className="grid gap-3 text-sm text-muted md:text-right">
            <p>
              <span className="text-zinc-400">Sources tracked: </span>
              <span className="font-mono text-accent">{initial.feeds.length}</span>
            </p>
            <p>
              <span className="text-zinc-400">Items loaded: </span>
              <span className="font-mono text-zinc-200">{base.length}</span>
            </p>
            <p>
              <span className="text-zinc-400">Feed health: </span>
              <span className="font-mono text-zinc-200">
                {health.ok}/{health.total} OK
              </span>
              {health.pending ? (
                <span className="ml-2 font-mono text-amber-200/90">{health.pending} pending</span>
              ) : null}
              {health.lastErrorSample ? (
                <span className="mt-1 block text-xs text-amber-200/80">Sample error: {health.lastErrorSample}</span>
              ) : null}
            </p>
            <p className="text-xs text-muted-soft">
              Last updated: {initial.lastGlobalFetch ?? "—"} · Manual refresh uses{" "}
              <code className="font-mono text-zinc-400">POST /api/ingest</code>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { v: string; t: string }[];
}) {
  return (
    <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-soft">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-white/[0.08] bg-ink-900 px-2 py-1.5 text-xs font-medium text-zinc-100 outline-none focus:border-accent/40"
      >
        {options.map((o) => (
          <option key={o.v} value={o.v}>
            {o.t}
          </option>
        ))}
      </select>
    </label>
  );
}

function TrendingStrip({ items }: { items: FeedItemView[] }) {
  return (
    <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
      {items.map((item) => (
        <a
          key={item.id}
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          className="min-w-[260px] max-w-[280px] shrink-0 rounded-2xl border border-white/[0.08] bg-ink-850/80 p-4 shadow-card transition hover:border-accent/30"
        >
          <p className="line-clamp-2 text-sm font-medium text-zinc-50">{item.title}</p>
          <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] uppercase tracking-wide text-muted">
            <span className="rounded bg-white/[0.06] px-2 py-0.5 text-zinc-300">{item.source_name}</span>
            <span className="rounded bg-accent/10 px-2 py-0.5 text-accent">{item.source_group}</span>
          </div>
        </a>
      ))}
    </div>
  );
}

function SourcePanel({ feeds }: { feeds: FeedRow[] }) {
  const groups = useMemo(() => {
    const m = new Map<string, FeedRow[]>();
    for (const f of feeds) {
      const k = f.source_group;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(f);
    }
    return m;
  }, [feeds]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {[...groups.entries()].map(([g, list]) => (
        <div key={g} className="rounded-2xl border border-white/[0.08] bg-ink-900/40 p-5">
          <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">{g.replace(/_/g, " ")}</h3>
          <ul className="mt-4 space-y-3">
            {list.map((f) => (
              <li
                key={f.id}
                className="flex flex-col gap-1 rounded-xl border border-white/[0.06] bg-ink-950/50 px-3 py-2 md:flex-row md:items-center md:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-100">{f.source_name}</p>
                  <p className="break-all text-[11px] text-muted-soft">{f.url}</p>
                </div>
                <div className="flex flex-wrap gap-2 text-[10px] uppercase tracking-wide">
                  <span className="rounded bg-white/[0.06] px-2 py-0.5 text-zinc-300">{f.source_type}</span>
                  <span
                    className={
                      f.last_error
                        ? "rounded bg-rose-500/15 px-2 py-0.5 text-rose-200"
                        : f.last_success_at
                          ? "rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200"
                          : "rounded bg-amber-500/15 px-2 py-0.5 text-amber-100"
                    }
                  >
                    {f.last_error ? "Issue" : f.last_success_at ? "OK" : "Pending"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function summarizeHealth(feeds: FeedRow[]) {
  const total = feeds.length;
  const ok = feeds.filter((f) => Boolean(f.last_success_at) && !f.last_error).length;
  const pending = feeds.filter((f) => !f.last_success_at && !f.last_error).length;
  const bad = feeds.find((f) => f.last_error);
  return { ok, total, pending, lastErrorSample: bad?.last_error ?? null };
}

function EmptyIngest() {
  return (
    <div className="rounded-3xl border border-accent/25 bg-accent/5 px-6 py-10 text-center">
      <h2 className="text-lg font-semibold text-white">No items yet</h2>
      <p className="mt-2 text-sm text-muted">
        Apply the SQL migrations in Supabase, add your service role key for ingestion, then run a refresh.
      </p>
      <ol className="mx-auto mt-4 max-w-xl list-decimal space-y-2 pl-5 text-left text-sm text-muted-soft">
        <li>Copy <code className="font-mono text-zinc-400">.env.example</code> to <code className="font-mono">.env.local</code> and fill keys.</li>
        <li>Create schema and seed feeds in the Supabase SQL editor or via MCP (<code className="font-mono">apply_migration</code> / <code className="font-mono">execute_sql</code>).</li>
        <li>Set <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> (server-only).</li>
        <li>Click <strong className="text-zinc-300">Refresh feeds</strong> or POST to <code className="font-mono">/api/ingest</code>.</li>
      </ol>
    </div>
  );
}
