-- ====================================================================
-- Migration: Optional dedicated topics column on articles table
-- Note: Topics are also persisted cleanly in body metadata so authors
-- can add/edit topics immediately even before running this SQL.
-- ====================================================================

ALTER TABLE public.articles
ADD COLUMN IF NOT EXISTS topics text[] DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_articles_topics
ON public.articles USING gin (topics);
