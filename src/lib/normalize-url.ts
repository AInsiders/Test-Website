export function normalizeUrlForDedupe(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = "";
    const drop = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid"];
    for (const k of drop) u.searchParams.delete(k);
    let path = u.pathname.replace(/\/+$/, "");
    if (path === "") path = "/";
    u.pathname = path;
    return u.href.toLowerCase();
  } catch {
    return raw.trim().toLowerCase();
  }
}

export function dedupeKeyFromItem(link: string, guid?: string): string {
  const g = guid?.trim();
  if (g && g.length > 8 && !g.startsWith("http")) return `guid:${g}`;
  return `url:${normalizeUrlForDedupe(link)}`;
}
