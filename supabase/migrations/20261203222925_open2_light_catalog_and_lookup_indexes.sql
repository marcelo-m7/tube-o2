set local lock_timeout='3s';
create view public.v_video_catalog_light with (security_invoker=true) as
select v.id,v.slug,v.youtube_id,v.title,v.channel_name,v.thumbnail_url,v.category_id,v.language,v.duration_seconds,v.view_count,v.favorites_count,v.playlist_add_count,v.is_featured,v.created_at,v.updated_at,c.name as category_name,c.slug as category_slug,c.color as category_color
from public.videos v left join public.categories c on c.id=v.category_id;
revoke all on public.v_video_catalog_light from public,anon,authenticated;
grant select on public.v_video_catalog_light to anon,authenticated,service_role;
comment on view public.v_video_catalog_light is 'Lightweight public catalog projection. For enriched details, transcript and permission-dependent playlist counts use v_video_exhibition.';
create index if not exists ai_enrichments_video_latest_catalog_idx on public.ai_enrichments(video_id,created_at desc nulls last);
create index if not exists playlist_videos_video_playlist_catalog_idx on public.playlist_videos(video_id,playlist_id);
notify pgrst,'reload schema';
