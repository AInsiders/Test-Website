/**
 * New Tech Insiders — static dashboard (GitHub Pages).
 * Loads config from window.NTI_CONFIG (set in config.js).
 */

/** @typedef {{ dedupe_key: string, title: string, link: string, summary: string | null, published_at: string | null, content_type: string, category: string, source_group: string, source_name: string, source_type: string, feed_url: string, image_url: string | null, has_valid_image: boolean, channel_name: string | null }} NormalizedItem */

const GROUP_META = {
  ai_news: { title: "AI News / Blogs", desc: "Editorial coverage and industry motion." },
  ai_research: { title: "AI Research / Technical", desc: "Labs, papers, tools, and technical depth." },
  ai_policy: { title: "AI Policy & Ethics", desc: "Governance, institutions, and societal impact." },
  ai_product: { title: "AI Product / Discovery", desc: "Ships, tools, and discovery surfaces." },
  ai_youtube: { title: "AI YouTube Channels", desc: "Video-native analysis and briefings." },
};

const FUTURE_CATEGORY_META = [
  { id: "biotech", title: "Biotech", description: "Reserved for precision biology and health tech feeds." },
  { id: "military", title: "Military Tech", description: "Reserved for defense innovation and dual-use systems." },
  { id: "robotics", title: "Robotics", description: "Reserved for embodied AI and automation sources." },
  { id: "cyber", title: "Cybersecurity", description: "Reserved for threat intel and security research." },
  { id: "semiconductors", title: "Semiconductors", description: "Reserved for silicon, fabs, and accelerators." },
  { id: "space", title: "Space Tech", description: "Reserved for launch, satellite, and exploration feeds." },
];

let rawPayload = null;
/** @type {NormalizedItem[]} */
let allItems = [];
/** @type {any[]} */
let health = [];

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getConfig() {
  const c = window.NTI_CONFIG;
  if (!c?.supabaseUrl || !c?.supabaseAnonKey || !c?.edgeFunctionName) return null;
  return c;
}

function functionUrl(cfg) {
  const base = cfg.supabaseUrl.replace(/\/+$/, "");
  return `${base}/functions/v1/${cfg.edgeFunctionName}`;
}

function relTime(iso) {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const diff = Date.now() - t;
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

function sortNewest(a, b) {
  const ta = a.published_at ? new Date(a.published_at).getTime() : 0;
  const tb = b.published_at ? new Date(b.published_at).getTime() : 0;
  return tb - ta;
}

function applyFilters() {
  const q = (document.getElementById("search")?.value || "").trim().toLowerCase();
  const st = document.getElementById("f-source-type")?.value || "all";
  const grp = document.getElementById("f-group")?.value || "all";
  const topic = document.getElementById("f-topic")?.value || "all";
  const ct = document.getElementById("f-content")?.value || "all";

  let rows = [...allItems];
  if (st !== "all") rows = rows.filter((i) => i.source_type === st);
  if (grp !== "all") rows = rows.filter((i) => i.source_group === grp);
  if (topic !== "all") rows = rows.filter((i) => i.category === topic);
  if (ct === "articles") rows = rows.filter((i) => i.content_type !== "video");
  if (ct === "videos") rows = rows.filter((i) => i.content_type === "video");
  if (q) {
    rows = rows.filter((i) => {
      return (
        i.title.toLowerCase().includes(q) ||
        (i.summary && i.summary.toLowerCase().includes(q)) ||
        i.source_name.toLowerCase().includes(q) ||
        (i.channel_name && i.channel_name.toLowerCase().includes(q))
      );
    });
  }
  rows.sort(sortNewest);
  return rows;
}

function renderCard(item) {
  const hasImg = Boolean(item.has_valid_image && item.image_url);
  const groupLabel = (GROUP_META[item.source_group]?.title || item.source_group).split(" / ")[0];
  const futureMeta = FUTURE_CATEGORY_META.find((c) => c.id === item.category);
  const accentLabel = futureMeta ? futureMeta.title : groupLabel;

  const badgesTop = hasImg
    ? `<div class="card-badges-float">
         <span class="badge">${esc(item.source_name)}</span>
         <span class="badge accent">${esc(accentLabel)}</span>
       </div>`
    : "";

  const media = hasImg
    ? `<div class="card-media">
         <img src="${esc(item.image_url)}" alt="${esc(item.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" />
         ${badgesTop}
       </div>`
    : `<div class="card-head">
         <span class="badge">${esc(item.source_name)}</span>
         <span class="badge accent">${esc(accentLabel)}</span>
         <span class="badge">${esc(item.content_type)}</span>
       </div>`;

  const summary = item.summary
    ? `<p class="card-summary">${esc(item.summary)}</p>`
    : `<p class="card-summary" style="font-style:italic;color:var(--muted2)">No excerpt available.</p>`;

  const ch =
    item.channel_name && item.content_type === "video"
      ? `<span class="badge" style="background:rgba(255,255,255,0.06)">${esc(item.channel_name)}</span>`
      : "";

  return `<a class="card" href="${esc(item.link)}" target="_blank" rel="noopener noreferrer">
    ${media}
    <div class="card-body">
      <h3 class="card-title">${esc(item.title)}</h3>
      ${summary}
      <div class="card-meta">
        <span class="mono">${esc(relTime(item.published_at))}</span>
        ${ch}
        <span class="badge" style="text-transform:none;letter-spacing:0">${esc(item.source_type)}</span>
      </div>
    </div>
  </a>`;
}

function setHtml(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function renderGrid(id, items, limit) {
  const slice = typeof limit === "number" ? items.slice(0, limit) : items;
  if (!slice.length) {
    setHtml(id, `<div class="empty">No items match your filters.</div>`);
    return;
  }
  setHtml(
    id,
    `<div class="grid cols-2 cols-3">${slice.map(renderCard).join("")}</div>`,
  );
}

function groupBySourceName(items) {
  const m = new Map();
  for (const it of items) {
    if (!m.has(it.source_name)) m.set(it.source_name, []);
    m.get(it.source_name).push(it);
  }
  return m;
}

function renderSources(filtered) {
  const map = groupBySourceName(allItems);
  const healthMap = new Map(health.map((h) => [h.source_name, h]));
  let html = "";
  for (const [gkey, meta] of Object.entries(GROUP_META)) {
    const names = [...map.keys()].filter((n) => {
      const sample = map.get(n)[0];
      return sample.source_group === gkey;
    });
    if (!names.length) continue;
    html += `<div class="source-group"><h3>${esc(meta.title)}</h3><ul class="source-list">`;
    for (const n of names.sort((a, b) => a.localeCompare(b))) {
      const hrow = healthMap.get(n);
      const st = hrow?.ok ? "ok" : hrow && !hrow.ok ? "bad" : "pending";
      const label = hrow?.ok ? "OK" : hrow && !hrow.ok ? "Issue" : "Pending";
      html += `<li class="source-row">
        <div>
          <strong>${esc(n)}</strong>
          <div class="source-url">${esc(hrow?.feed_url || map.get(n)[0].feed_url)}</div>
        </div>
        <div style="display:flex;gap:0.35rem;flex-wrap:wrap;align-items:center">
          <span class="status ${st}">${label}</span>
          <span class="badge" style="text-transform:none">${esc(map.get(n)[0].source_type)}</span>
        </div>
      </li>`;
    }
    html += `</ul></div>`;
  }
  setHtml("sources", html || `<div class="empty">No source metadata.</div>`);
}

function renderTrending(items) {
  const strip = items
    .slice(0, 36)
    .map(
      (i) => `<div class="strip-card">
      <p class="strip-title">${esc(i.title)}</p>
      <div style="margin-top:0.65rem;display:flex;flex-wrap:wrap;gap:0.35rem">
        <span class="badge">${esc(i.source_name)}</span>
        <span class="badge accent">${esc((FUTURE_CATEGORY_META.find((c) => c.id === i.category) || {}).title || i.source_group)}</span>
      </div>
    </div>`,
    )
    .join("");
  setHtml("trending", `<div class="strip">${strip}</div>`);
}

function updateFooter(meta) {
  const ok = health.filter((h) => h.ok).length;
  const bad = health.find((h) => !h.ok);
  setHtml(
    "footer-meta",
    `<div>
        <div><span style="color:var(--muted2)">Sources:</span> <span class="mono" style="color:var(--accent)">${meta?.source_count ?? "—"}</span></div>
        <div><span style="color:var(--muted2)">Items:</span> <span class="mono">${meta?.item_count ?? allItems.length}</span></div>
        <div><span style="color:var(--muted2)">Feeds healthy:</span> <span class="mono">${ok}/${health.length}</span></div>
        ${bad ? `<div class="mono" style="margin-top:0.35rem;font-size:0.75rem;color:#fcd34d">Sample error: ${esc(bad.error)}</div>` : ""}
        <div style="margin-top:0.5rem;font-size:0.75rem;color:var(--muted2)">Generated: ${esc(rawPayload?.generated_at || "—")}</div>
        ${
          rawPayload?.meta?.feed_catalog
            ? `<div style="margin-top:0.35rem;font-size:0.75rem;color:var(--muted2)">Feed list: <span class="mono">${esc(rawPayload.meta.feed_catalog)}</span> (Supabase <code class="mono">public.feeds</code>)</div>`
            : ""
        }
      </div>`,
  );
}

function refreshAll() {
  const filtered = applyFilters();
  const videos = [...allItems].filter((i) => i.content_type === "video").sort(sortNewest);
  const articles = [...allItems].filter((i) => i.content_type !== "video").sort(sortNewest);

  const futureIds = new Set(FUTURE_CATEGORY_META.map((c) => c.id));
  const heroPool = allItems
    .filter(
      (i) =>
        i.content_type !== "video" &&
        ((i.source_group === "ai_news" || i.source_group === "ai_research" || i.source_group === "ai_policy") ||
          futureIds.has(i.category)),
    )
    .sort(sortNewest);
  const hero = heroPool.length ? heroPool.slice(0, 6) : [...allItems].sort(sortNewest).slice(0, 6);
  renderGrid("hero-grid", hero, undefined);

  for (const key of Object.keys(GROUP_META)) {
    const sub = filtered.filter((i) => i.source_group === key);
    renderGrid(`group-${key}`, sub, 12);
  }

  renderFuturePanels(filtered);
  renderGrid("videos-grid", videos, 14);
  renderGrid("articles-grid", articles, 18);
  renderSources(filtered);
  renderTrending(filtered);

  document.getElementById("filter-count").textContent = String(filtered.length);
}

function renderFuturePanels(filtered) {
  const byTopic = new Map();
  for (const c of FUTURE_CATEGORY_META) byTopic.set(c.id, []);

  for (const it of filtered) {
    if (byTopic.has(it.category)) byTopic.get(it.category).push(it);
  }

  const html = FUTURE_CATEGORY_META.map((c) => {
    const list = byTopic.get(c.id) || [];
    const sorted = [...list].sort(sortNewest).slice(0, 4);

    if (!sorted.length) {
      return `<div class="future-card">
        <div>
          <h3>${esc(c.title)}</h3>
          <p>${esc(c.description)}</p>
        </div>
        <div class="future-await">Awaiting feeds</div>
      </div>`;
    }

    const itemsHtml = sorted
      .map(
        (i) => `<a class="future-mini" href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">
          <div class="future-mini-title">${esc(i.title)}</div>
          <div class="future-mini-meta">
            <span class="badge">${esc(i.source_name)}</span>
            <span class="mono">${esc(relTime(i.published_at))}</span>
          </div>
        </a>`,
      )
      .join("");

    return `<div class="future-card">
      <div>
        <h3>${esc(c.title)}</h3>
        <p>${esc(c.description)}</p>
        <div class="future-subcount">${list.length} items</div>
        <div class="future-mini-list">${itemsHtml}</div>
      </div>
      <div class="future-await">Roadmap lane</div>
    </div>`;
  }).join("");

  setHtml("future-grid", html);
}

async function loadData() {
  const cfg = getConfig();
  const banner = document.getElementById("config-banner");
  if (!cfg) {
    banner.classList.remove("hidden");
    banner.textContent =
      "Missing config: copy docs/config.example.js to docs/config.js and set supabaseUrl, supabaseAnonKey (anon JWT), and edgeFunctionName.";
    setHtml("hero-grid", `<div class="skel"></div><div class="skel"></div><div class="skel"></div>`);
    renderFuturePanels([]);
    return;
  }
  banner.classList.add("hidden");

  const url = functionUrl(cfg);
  const btn = document.getElementById("btn-refresh");
  btn.disabled = true;
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        apikey: cfg.supabaseAnonKey,
        Accept: "application/json",
      },
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("Non-JSON response from Edge Function");
    }
    if (!res.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    if (data.stub) {
      throw new Error(
        "Edge Function is still the placeholder stub. Deploy supabase/functions/feed-dashboard/index.ts (Supabase CLI, Dashboard, or MCP deploy_edge_function), then refresh.",
      );
    }
    rawPayload = data;
    allItems = Array.isArray(data.items) ? data.items : [];
    health = Array.isArray(data.health) ? data.health : [];
    document.getElementById("status-pill").textContent = `Loaded ${allItems.length} items`;
    updateFooter(data.meta);
    refreshAll();
  } catch (e) {
    console.error(e);
    document.getElementById("status-pill").textContent = "Load failed";
    const msg = e instanceof Error ? e.message : "Error";
    banner.classList.remove("hidden");
    banner.textContent = msg;
    renderFuturePanels([]);
    setHtml(
      "hero-grid",
      `<div class="empty">No feed data loaded yet. Ensure the Edge Function is deployed (not the stub), then refresh.</div>`,
    );
    for (const key of Object.keys(GROUP_META)) {
      renderGrid(`group-${key}`, [], 12);
    }
    renderGrid("videos-grid", [], 14);
    renderGrid("articles-grid", [], 18);
    setHtml("sources", `<div class="empty">No source metadata.</div>`);
    setHtml("trending", `<div class="empty">No trending items yet.</div>`);
    document.getElementById("filter-count").textContent = "0";
  } finally {
    btn.disabled = false;
  }
}

function wireUi() {
  document.getElementById("search")?.addEventListener("input", refreshAll);
  ["f-source-type", "f-group", "f-topic", "f-content"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", refreshAll);
  });
  document.getElementById("btn-refresh")?.addEventListener("click", () => loadData());
}

wireUi();
loadData();
