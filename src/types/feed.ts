export type SourceGroup =
  | "ai_news"
  | "ai_research"
  | "ai_policy"
  | "ai_product"
  | "ai_youtube";

export type ContentType = "article" | "research" | "product" | "video";

export type SourceType = "rss" | "atom" | "youtube";

export type FeedCategory = "ai" | "biotech" | "military" | "robotics" | "cyber" | "semiconductors" | "space";

export type FeedRow = {
  id: string;
  url: string;
  source_name: string;
  category: string;
  source_group: string;
  source_type: string;
  display_order: number;
  last_fetched_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  consecutive_failures: number;
};

export type FeedItemRow = {
  id: string;
  feed_id: string;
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
  fetched_at: string;
};

export const SOURCE_GROUP_LABELS: Record<SourceGroup, { title: string; description: string }> = {
  ai_news: {
    title: "AI News Sites",
    description: "Editorial coverage, product moves, and industry signals.",
  },
  ai_research: {
    title: "AI Research Feeds",
    description: "Labs, papers, and technical deep dives.",
  },
  ai_policy: {
    title: "AI Policy & Ethics",
    description: "Governance, institutions, and societal impact.",
  },
  ai_product: {
    title: "AI Product / Tools",
    description: "Launches, tools, and discovery from the builder ecosystem.",
  },
  ai_youtube: {
    title: "AI YouTube Channels",
    description: "Video explainers, briefings, and channel-native analysis.",
  },
};

export const FUTURE_CATEGORY_META: {
  id: FeedCategory;
  title: string;
  description: string;
}[] = [
  { id: "biotech", title: "Biotech", description: "Reserved for precision biology and health tech feeds." },
  { id: "military", title: "Military Tech", description: "Reserved for defense innovation and dual-use systems." },
  { id: "robotics", title: "Robotics", description: "Reserved for embodied AI and automation sources." },
  { id: "cyber", title: "Cybersecurity", description: "Reserved for threat intel and security research." },
  { id: "semiconductors", title: "Semiconductors", description: "Reserved for silicon, fabs, and accelerators." },
  { id: "space", title: "Space Tech", description: "Reserved for launch, satellite, and exploration feeds." },
];
