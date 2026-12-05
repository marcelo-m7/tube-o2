SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='20s';
SET LOCAL search_path=public,pg_catalog;
-- Aggregate repeated metrics once under the original caller's RLS.
CREATE OR REPLACE VIEW public.v_home_exhibition WITH (security_invoker=true) AS
WITH video_metrics AS MATERIALIZED (
 SELECT count(*)::integer videos_total,
 count(*) filter(where enrichment_short_summary IS NOT NULL OR transcript_summary IS NOT NULL)::integer videos_with_summaries,
 count(*) filter(where enrichment_semantic_tags IS NOT NULL AND array_length(enrichment_semantic_tags,1)>0)::integer videos_with_tags,
 count(*) filter(where transcript_status='completed')::integer transcripts_completed,
 count(*) filter(where created_at>=now()-interval '30 days')::integer recent_submissions
 FROM public.v_video_exhibition
), playlist_metrics AS MATERIALIZED (
 SELECT count(*)::integer playlists_total,
 count(*) filter(where coalesce(video_count,0)>0)::integer public_non_empty_playlists,
 count(*) filter(where course_code IS NOT NULL)::integer curricular_playlists
 FROM public.v_playlist_exhibition WHERE is_public IS TRUE
)
SELECT now() AS generated_at,
    jsonb_build_object('videos_total', (SELECT videos_total FROM video_metrics), 'playlists_total', (SELECT playlists_total FROM playlist_metrics), 'categories_total', COALESCE(( SELECT count(*)::integer AS count
           FROM categories), 0), 'videos_with_summaries', (SELECT videos_with_summaries FROM video_metrics), 'videos_with_tags', (SELECT videos_with_tags FROM video_metrics), 'public_non_empty_playlists', (SELECT public_non_empty_playlists FROM playlist_metrics), 'curricular_playlists', (SELECT curricular_playlists FROM playlist_metrics)) AS metrics,
    COALESCE(( SELECT jsonb_agg(jsonb_build_object('id', video.id, 'slug', video.slug, 'youtube_id', video.youtube_id, 'title', video.title, 'channel_name', video.channel_name, 'thumbnail_url', video.thumbnail_url, 'language', video.language, 'duration_seconds', video.duration_seconds, 'view_count', video.view_count, 'favorites_count', video.favorites_count, 'playlist_add_count', video.playlist_add_count, 'category_name', video.category_name, 'category_slug', video.category_slug, 'category_color', video.category_color, 'summary', COALESCE(video.enrichment_short_summary, video.transcript_summary), 'semantic_tags', video.enrichment_semantic_tags) ORDER BY video.is_featured DESC, video.view_count DESC NULLS LAST, video.created_at DESC) AS jsonb_agg
           FROM ( SELECT v_video_exhibition.id,
                    v_video_exhibition.youtube_id,
                    v_video_exhibition.title,
                    v_video_exhibition.description,
                    v_video_exhibition.channel_name,
                    v_video_exhibition.duration_seconds,
                    v_video_exhibition.thumbnail_url,
                    v_video_exhibition.language,
                    v_video_exhibition.category_id,
                    v_video_exhibition.submitted_by,
                    v_video_exhibition.view_count,
                    v_video_exhibition.is_featured,
                    v_video_exhibition.created_at,
                    v_video_exhibition.updated_at,
                    v_video_exhibition.favorites_count,
                    v_video_exhibition.playlist_add_count,
                    v_video_exhibition.category_name,
                    v_video_exhibition.category_slug,
                    v_video_exhibition.category_color,
                    v_video_exhibition.submitted_by_username,
                    v_video_exhibition.submitted_by_display_name,
                    v_video_exhibition.submitted_by_avatar_url,
                    v_video_exhibition.enrichment_optimized_title,
                    v_video_exhibition.enrichment_short_summary,
                    v_video_exhibition.enrichment_summary_description,
                    v_video_exhibition.enrichment_cultural_relevance,
                    v_video_exhibition.enrichment_semantic_tags,
                    v_video_exhibition.enrichment_language,
                    v_video_exhibition.playlist_count,
                    v_video_exhibition.comment_count,
                    v_video_exhibition.detected_language,
                    v_video_exhibition.effective_language,
                    v_video_exhibition.transcript_summary,
                    v_video_exhibition.transcript_language,
                    v_video_exhibition.transcript_status,
                    v_video_exhibition.slug
                   FROM v_video_exhibition
                  WHERE v_video_exhibition.thumbnail_url IS NOT NULL AND v_video_exhibition.thumbnail_url <> ''::text
                  ORDER BY v_video_exhibition.is_featured DESC, v_video_exhibition.view_count DESC NULLS LAST, v_video_exhibition.created_at DESC
                 LIMIT 8) video), '[]'::jsonb) AS hero_videos,
    COALESCE(( SELECT jsonb_agg(jsonb_build_object('id', category.id, 'name', category.name, 'slug', category.slug, 'icon', category.icon, 'color', category.color, 'video_count', COALESCE(counts.video_count, 0)) ORDER BY category.name) AS jsonb_agg
           FROM categories category
             LEFT JOIN LATERAL ( SELECT count(*)::integer AS video_count
                   FROM v_video_exhibition video
                  WHERE video.category_id = category.id) counts ON true), '[]'::jsonb) AS categories,
    COALESCE(( SELECT jsonb_agg(jsonb_build_object('id', playlist.id, 'name', playlist.name, 'slug', playlist.slug, 'description', playlist.description, 'thumbnail_url', COALESCE(playlist.thumbnail_url, playlist.preview_video_thumbnail_url), 'course_code', playlist.course_code, 'unit_code', playlist.unit_code, 'language', playlist.language, 'is_ordered', playlist.is_ordered, 'video_count', playlist.video_count, 'total_duration_seconds', playlist.total_duration_seconds, 'preview_video_title', playlist.preview_video_title, 'preview_video_thumbnail_url', playlist.preview_video_thumbnail_url, 'preview_video_channel_name', playlist.preview_video_channel_name) ORDER BY playlist.video_count DESC NULLS LAST, playlist.activity_at DESC NULLS LAST) AS jsonb_agg
           FROM ( SELECT v_playlist_exhibition.id,
                    v_playlist_exhibition.name,
                    v_playlist_exhibition.slug,
                    v_playlist_exhibition.description,
                    v_playlist_exhibition.author_id,
                    v_playlist_exhibition.thumbnail_url,
                    v_playlist_exhibition.course_code,
                    v_playlist_exhibition.unit_code,
                    v_playlist_exhibition.language,
                    v_playlist_exhibition.is_public,
                    v_playlist_exhibition.is_ordered,
                    v_playlist_exhibition.created_at,
                    v_playlist_exhibition.updated_at,
                    v_playlist_exhibition.video_count,
                    v_playlist_exhibition.total_duration_seconds,
                    v_playlist_exhibition.author_username,
                    v_playlist_exhibition.author_display_name,
                    v_playlist_exhibition.author_avatar_url,
                    v_playlist_exhibition.collaborator_count,
                    v_playlist_exhibition.preview_video_id,
                    v_playlist_exhibition.preview_video_title,
                    v_playlist_exhibition.preview_video_thumbnail_url,
                    v_playlist_exhibition.preview_video_channel_name,
                    v_playlist_exhibition.activity_at
                   FROM v_playlist_exhibition
                  WHERE v_playlist_exhibition.is_public IS TRUE AND COALESCE(v_playlist_exhibition.video_count, 0) > 0
                  ORDER BY v_playlist_exhibition.video_count DESC NULLS LAST, v_playlist_exhibition.activity_at DESC NULLS LAST
                 LIMIT 6) playlist), '[]'::jsonb) AS featured_playlists,
    COALESCE(( SELECT jsonb_agg(jsonb_build_object('playlist_id', item.playlist_id, 'course_code', item.course_code, 'course_name', item.course_name, 'unit_code', item.unit_code, 'playlist_name', item.playlist_name, 'playlist_slug', item.playlist_slug, 'playlist_description', item.playlist_description, 'language', item.language, 'video_count', item.video_count, 'thumbnail_url', item.thumbnail_url, 'semester_label', item.semester_label, 'video_range', item.video_range) ORDER BY item.video_count DESC NULLS LAST, item.course_code, item.unit_code) AS jsonb_agg
           FROM ( SELECT v_course_playlist_catalog.playlist_id,
                    v_course_playlist_catalog.course_code,
                    v_course_playlist_catalog.course_name,
                    v_course_playlist_catalog.unit_code,
                    v_course_playlist_catalog.playlist_name,
                    v_course_playlist_catalog.playlist_slug,
                    v_course_playlist_catalog.playlist_description,
                    v_course_playlist_catalog.language,
                    v_course_playlist_catalog.is_public,
                    v_course_playlist_catalog.is_ordered,
                    v_course_playlist_catalog.video_count,
                    v_course_playlist_catalog.total_duration_seconds,
                    v_course_playlist_catalog.thumbnail_url,
                    v_course_playlist_catalog.author_id,
                    v_course_playlist_catalog.created_at,
                    v_course_playlist_catalog.updated_at,
                    v_course_playlist_catalog.semester_label,
                    v_course_playlist_catalog.video_range,
                    v_course_playlist_catalog.collaborators_count,
                    v_course_playlist_catalog.playlist_videos_rows
                   FROM v_course_playlist_catalog
                  WHERE v_course_playlist_catalog.is_public IS TRUE AND COALESCE(v_course_playlist_catalog.video_count, 0) > 0
                  ORDER BY v_course_playlist_catalog.video_count DESC NULLS LAST, v_course_playlist_catalog.course_code, v_course_playlist_catalog.unit_code
                 LIMIT 4) item), '[]'::jsonb) AS facodi_highlights,
    jsonb_build_object('with_summaries', (SELECT videos_with_summaries FROM video_metrics), 'with_tags', (SELECT videos_with_tags FROM video_metrics), 'transcripts_completed', (SELECT transcripts_completed FROM video_metrics), 'recent_submissions', (SELECT recent_submissions FROM video_metrics)) AS curation_signals;

