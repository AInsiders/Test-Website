import type { Item } from "rss-parser";

type LooseItem = Item & {
  enclosure?: { url?: string; type?: string };
  "media:thumbnail"?: { $?: { url?: string }; url?: string } | string;
  "media:content"?: { $?: { url?: string; width?: string; height?: string } } | string;
  "media:group"?: {
    "media:thumbnail"?: { $?: { url?: string } } | { $?: { url?: string } }[];
  };
};

function pickString(v: unknown): string | null {
  if (typeof v === "string" && v.startsWith("http")) return v;
  return null;
}

export function extractThumbnailUrl(item: Item): string | null {
  const it = item as LooseItem;

  const enc = it.enclosure;
  if (enc?.url && enc.type?.toLowerCase().startsWith("image/")) return enc.url;

  const mt = it["media:thumbnail"];
  if (typeof mt === "string" && mt.startsWith("http")) return mt;
  if (mt && typeof mt === "object") {
    const u = (mt as { $?: { url?: string }; url?: string }).$?.url ?? (mt as { url?: string }).url;
    if (u && u.startsWith("http")) return u;
  }

  const mc = it["media:content"];
  if (mc && typeof mc === "object" && "$" in mc) {
    const u = (mc as { $?: { url?: string; medium?: string } }).$?.url;
    const medium = (mc as { $?: { medium?: string } }).$?.medium;
    if (u && u.startsWith("http") && (!medium || medium === "image")) return u;
  }

  const group = it["media:group"];
  if (group?.["media:thumbnail"]) {
    const thumbs = group["media:thumbnail"];
    const arr = Array.isArray(thumbs) ? thumbs : [thumbs];
    for (const th of arr) {
      const u = th && typeof th === "object" ? th.$?.url : null;
      if (u && u.startsWith("http")) return u;
    }
  }

  const content = item.content || item["content:encoded"] || "";
  if (typeof content === "string") {
    const m = content.match(/https?:\/\/[^\s"'<>]+\.(?:jpg|jpeg|png|webp|gif)(?:\?[^\s"'<>]*)?/i);
    if (m) return m[0];
  }

  return pickString((item as { image?: { url?: string } }).image?.url);
}
