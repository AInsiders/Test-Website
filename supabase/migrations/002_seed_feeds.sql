-- Seed initial AI feed groups (idempotent)

insert into public.feeds (url, source_name, category, source_group, source_type, display_order)
values
  ('https://blogs.nvidia.com/blog/category/auto/feed/', 'NVIDIA Blog', 'ai', 'ai_news', 'rss', 10),
  ('https://www.wired.com/feed/tag/ai/latest/rss', 'Wired AI', 'ai', 'ai_news', 'rss', 20),
  ('https://www.aitrends.com/feed/', 'AI Trends', 'ai', 'ai_news', 'rss', 30),
  ('https://dailyai.com/feed/', 'DailyAI', 'ai', 'ai_news', 'rss', 40),
  ('https://www.gadgets360.com/rss/ai/feeds', 'Gadgets 360 AI', 'ai', 'ai_news', 'rss', 50),
  ('https://deepmind.google/blog/rss.xml', 'Google DeepMind', 'ai', 'ai_news', 'rss', 60),
  ('https://machinelearningmastery.com/blog/feed/', 'Machine Learning Mastery', 'ai', 'ai_news', 'rss', 70),
  ('https://www.technologyreview.com/topic/artificial-intelligence/feed', 'MIT Technology Review AI', 'ai', 'ai_news', 'rss', 80),
  ('https://venturebeat.com/category/ai/feed/', 'VentureBeat AI', 'ai', 'ai_news', 'rss', 90),
  ('https://bair.berkeley.edu/blog/feed.xml', 'Berkeley AI Research', 'ai', 'ai_research', 'rss', 100),
  ('https://export.arxiv.org/rss/cs.AI', 'ArXiv AI', 'ai', 'ai_research', 'rss', 110),
  ('https://news.nononsenseapps.com/index.atom', 'Feeder News', 'ai', 'ai_research', 'atom', 120),
  ('https://www.producthunt.com/feed?category=artificial-intelligence', 'Product Hunt AI', 'ai', 'ai_product', 'rss', 130),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCkUedU1YAz3QEYycpxz5HKw', 'AI Research', 'ai', 'ai_youtube', 'youtube', 200),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UC5l7RouTQ60oUjLjt1Nh-UQ', 'AI Revolution', 'ai', 'ai_youtube', 'youtube', 210),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCED3hlYdD0SlCff7jJ8tF3Q', 'AI Samson', 'ai', 'ai_youtube', 'youtube', 220),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCIgnGlGkVRhd4qNFcEwLL4A', 'AI Search', 'ai', 'ai_youtube', 'youtube', 230),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCUTF61UNExRdjmoK5mXwWfQ', 'AI Uncovered', 'ai', 'ai_youtube', 'youtube', 240),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCFqXmQ56-Gp1rIKa-GoAJvQ', 'Andy Stapleton', 'ai', 'ai_youtube', 'youtube', 250),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCcIXc5mJsHVYTZR1maL5l9w', 'DeepLearningAI', 'ai', 'ai_youtube', 'youtube', 260),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCyqpZ8HY9FY5jH-RoVcwlnw', 'Dr. Know-it-all', 'ai', 'ai_youtube', 'youtube', 270),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCqzK60-oUOEq36uU9B1MMUg', 'Julia McCoy', 'ai', 'ai_youtube', 'youtube', 280),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCBvDIqM6rPVgdQ-D9JqKTGA', 'Matt Szaton', 'ai', 'ai_youtube', 'youtube', 290),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCwSozl89jl2zUDzQ4jGJD3g', 'Skill Leap AI', 'ai', 'ai_youtube', 'youtube', 300),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCHhYXsLBEVVnbvsq57n1MTQ', 'The AI Advantage', 'ai', 'ai_youtube', 'youtube', 310),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCKelCK4ZaO6HeEI1KQjqzWA', 'The AI Daily Brief', 'ai', 'ai_youtube', 'youtube', 320),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCbY9xX3_jW5c2fjlZVBI4cg', 'TheAIGRID', 'ai', 'ai_youtube', 'youtube', 330),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UC9Ryt3XOGYBoAJVsBHNGDzA', 'Theoretically Media', 'ai', 'ai_youtube', 'youtube', 340),
  ('https://www.youtube.com/feeds/videos.xml?channel_id=UCbfYPyITQ-7l4upoX8nvctg', 'Two Minute Papers', 'ai', 'ai_youtube', 'youtube', 350)
on conflict (url) do nothing;
