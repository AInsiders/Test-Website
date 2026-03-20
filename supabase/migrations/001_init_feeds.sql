-- New Tech Insiders — feeds + items schema
-- Run in Supabase SQL editor or via CLI.

create extension if not exists "pgcrypto";

create table if not exists public.feeds (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  source_name text not null,
  category text not null default 'ai',
  source_group text not null,
  source_type text not null check (source_type in ('rss', 'atom', 'youtube')),
  display_order int not null default 0,
  last_fetched_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  consecutive_failures int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.feed_items (
  id uuid primary key default gen_random_uuid(),
  feed_id uuid not null references public.feeds (id) on delete cascade,
  dedupe_key text not null,
  title text not null,
  link text not null,
  summary text,
  published_at timestamptz,
  content_type text not null check (content_type in ('article', 'research', 'product', 'video')),
  category text not null,
  source_group text not null,
  source_name text not null,
  image_url text,
  has_valid_image boolean not null default false,
  channel_name text,
  fetched_at timestamptz not null default now(),
  unique (dedupe_key)
);

create index if not exists feed_items_published_idx on public.feed_items (published_at desc nulls last);
create index if not exists feed_items_feed_idx on public.feed_items (feed_id);
create index if not exists feed_items_content_type_idx on public.feed_items (content_type);
create index if not exists feed_items_category_idx on public.feed_items (category);
create index if not exists feed_items_source_group_idx on public.feed_items (source_group);

alter table public.feeds enable row level security;
alter table public.feed_items enable row level security;

create policy "feeds_select_public" on public.feeds for select using (true);
create policy "feed_items_select_public" on public.feed_items for select using (true);

comment on table public.feeds is 'RSS/Atom/YouTube sources; writes via service role only.';
comment on table public.feed_items is 'Normalized items; dedupe_key is stable per story URL.';
