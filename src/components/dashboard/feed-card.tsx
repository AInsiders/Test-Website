"use client";

import Image from "next/image";
import { formatDistanceToNowStrict } from "date-fns";
import type { FeedItemView } from "@/lib/data";

function timeAgo(iso: string | null) {
  if (!iso) return "—";
  try {
    return formatDistanceToNowStrict(new Date(iso), { addSuffix: true });
  } catch {
    return "—";
  }
}

const groupChip: Record<string, string> = {
  ai_news: "AI News",
  ai_research: "Research",
  ai_policy: "Policy",
  ai_product: "Product",
  ai_youtube: "Video",
};

export function FeedCard({ item, dense }: { item: FeedItemView; dense?: boolean }) {
  const showMedia = Boolean(item.has_valid_image && item.image_url);
  const href = item.link;
  const when = timeAgo(item.published_at);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={[
        "group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-ink-850/80 shadow-card transition duration-300",
        "hover:-translate-y-0.5 hover:border-accent/25 hover:shadow-card-hover",
        dense ? "min-h-[220px]" : "min-h-[320px]",
      ].join(" ")}
    >
      {showMedia ? (
        <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-ink-800">
          <Image
            src={item.image_url!}
            alt={item.title.slice(0, 140)}
            fill
            className="object-cover transition duration-500 group-hover:scale-[1.03]"
            sizes="(max-width:768px) 100vw, (max-width:1200px) 50vw, 33vw"
            loading="lazy"
            unoptimized={item.image_url!.includes("arxiv.org")}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950 via-transparent to-transparent opacity-90" />
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-2">
            <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-white/90 ring-1 ring-white/10 backdrop-blur">
              {item.source_name}
            </span>
            <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent ring-1 ring-accent/25">
              {groupChip[item.source_group] ?? item.source_group}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex shrink-0 flex-wrap gap-2 border-b border-white/[0.06] bg-gradient-to-br from-ink-800/90 to-ink-900/40 px-5 pb-4 pt-5">
          <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-zinc-200 ring-1 ring-white/10">
            {item.source_name}
          </span>
          <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent ring-1 ring-accent/20">
            {groupChip[item.source_group] ?? item.source_group}
          </span>
          <span className="rounded-full bg-white/[0.04] px-2.5 py-0.5 text-[11px] uppercase tracking-wide text-muted">
            {item.content_type}
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-3 p-5 pt-4">
        <div className="flex items-start justify-between gap-3">
          <h3
            className={[
              "line-clamp-3 font-semibold leading-snug tracking-tight text-zinc-50 group-hover:text-white",
              dense ? "text-sm" : "text-base md:text-lg",
            ].join(" ")}
          >
            {item.title}
          </h3>
        </div>
        {item.summary ? (
          <p className="line-clamp-4 text-sm leading-relaxed text-muted">{item.summary}</p>
        ) : (
          <p className="text-sm italic text-muted-soft">No excerpt available for this item.</p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4 text-xs text-muted">
          <span className="font-mono text-[11px] text-zinc-400">{when}</span>
          {item.channel_name && item.content_type === "video" ? (
            <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] text-zinc-300">
              {item.channel_name}
            </span>
          ) : null}
          <span className="rounded-md bg-white/[0.04] px-2 py-0.5 text-[11px] uppercase tracking-wider text-muted-soft">
            {item.source_type}
          </span>
        </div>
      </div>
    </a>
  );
}
