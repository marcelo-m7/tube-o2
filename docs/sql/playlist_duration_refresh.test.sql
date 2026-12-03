-- Candidate is loaded by the workflow after the fixture.
DO $$ BEGIN
  IF has_function_privilege('anon','public._videos_after_thumbnail_update_refresh_playlists()','EXECUTE')
    OR has_function_privilege('authenticated','public._videos_after_thumbnail_update_refresh_playlists()','EXECUTE')
    OR NOT has_function_privilege('service_role','public._videos_after_thumbnail_update_refresh_playlists()','EXECUTE')
  THEN RAISE EXCEPTION 'trigger ACL changed'; END IF;
END $$;
UPDATE public.videos SET duration_seconds=90 WHERE id=1;
DO $$ BEGIN
  IF (SELECT total_duration_seconds FROM public.playlists WHERE id=1) <> 210
    OR (SELECT total_duration_seconds FROM public.playlists WHERE id=2) <> 150
    OR (SELECT total_duration_seconds FROM public.playlists WHERE id=3) <> 60
    OR (SELECT thumbnail_url FROM public.playlists WHERE id=1) <> 'editorial-cover'
    OR (SELECT thumbnail_url FROM public.playlists WHERE id=2) <> 'private-cover'
    OR (SELECT video_count FROM public.playlists WHERE id=1) <> 2
  THEN RAISE EXCEPTION 'duration-only update changed wrong fields or playlists'; END IF;
END $$;
UPDATE public.videos SET duration_seconds=duration_seconds+10 WHERE id IN (1,2);
UPDATE public.videos SET duration_seconds=NULL WHERE id=3;
UPDATE public.videos SET thumbnail_url='new-a' WHERE id=1;
UPDATE public.videos SET duration_seconds=42 WHERE id=4;
UPDATE public.videos SET duration_seconds=duration_seconds WHERE id=1;
DO $$ BEGIN
  IF (SELECT total_duration_seconds FROM public.playlists WHERE id=1) <> 230
    OR (SELECT total_duration_seconds FROM public.playlists WHERE id=2) <> 100
    OR (SELECT total_duration_seconds FROM public.playlists WHERE id=3) <> 0
    OR (SELECT thumbnail_url FROM public.playlists WHERE id=1) <> 'editorial-cover'
    OR (SELECT thumbnail_url FROM public.playlists WHERE id=2) <> 'new-a'
  THEN RAISE EXCEPTION 'multi-row, NULL, orphan or thumbnail regression'; END IF;
END $$;
BEGIN;
UPDATE public.videos SET duration_seconds=999 WHERE id=1;
ROLLBACK;
DO $$ BEGIN
  IF (SELECT total_duration_seconds FROM public.playlists WHERE id=1) <> 230
  THEN RAISE EXCEPTION 'rollback regression'; END IF;
END $$;
