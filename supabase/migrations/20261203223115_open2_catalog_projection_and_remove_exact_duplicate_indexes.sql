set local lock_timeout='3s';
drop index if exists public.idx_editor_applications_status;
drop index if exists tube.idx_tube_facodi_video_publications_facodi_video;
drop index if exists tube.idx_tube_modules_facodi_course;
drop index if exists tube.idx_tube_modules_facodi_unit;
create or replace view public.v_video_catalog_light with (security_invoker=true) as
select v.id,v.slug,v.youtube_id,v.title,v.channel_name,v.thumbnail_url,v.category_id,v.language,v.duration_seconds,v.view_count,v.favorites_count,v.playlist_add_count,v.is_featured,v.created_at,v.updated_at,c.name as category_name,c.slug as category_slug,c.color as category_color,v.description,v.submitted_by
from public.videos v left join public.categories c on c.id=v.category_id;
notify pgrst,'reload schema';
