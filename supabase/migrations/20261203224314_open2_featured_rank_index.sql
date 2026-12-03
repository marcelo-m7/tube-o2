set local lock_timeout='2s';
create index if not exists videos_featured_rank_idx on public.videos(view_count desc, created_at desc, id asc);
comment on index public.videos_featured_rank_idx is 'Supports bounded ranked video cards with deterministic ordering; avoids evaluating enrichment joins for the entire catalog before LIMIT.';
