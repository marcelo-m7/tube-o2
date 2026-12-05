-- UUID contract checks; run after candidate and queue are loaded.
UPDATE public.videos SET duration_seconds=90 WHERE id='00000000-0000-0000-0000-000000000001';
DO $test$
BEGIN
  IF (SELECT count(*) FROM lab_private.duration_events) <> 1 THEN RAISE EXCEPTION 'expected event'; END IF;
  IF lab_private.reconcile_durations(100) <> 1 THEN RAISE EXCEPTION 'unexpected drain'; END IF;
  IF (SELECT total_duration_seconds FROM public.playlists WHERE id='10000000-0000-0000-0000-000000000001') <> 210 THEN RAISE EXCEPTION 'FACODI total incorrect'; END IF;
  IF (SELECT total_duration_seconds FROM public.playlists WHERE id='10000000-0000-0000-0000-000000000002') <> 90 THEN RAISE EXCEPTION 'public total incorrect'; END IF;
  IF EXISTS(SELECT 1 FROM public.playlists WHERE thumbnail_url IS DISTINCT FROM 'editorial-cover') THEN RAISE EXCEPTION 'editorial cover modified'; END IF;
  IF has_schema_privilege('authenticated','lab_private','USAGE') OR has_function_privilege('anon','lab_private.reconcile_durations(integer)','EXECUTE') THEN RAISE EXCEPTION 'queue access leaked'; END IF;
END $test$;
UPDATE public.playlist_videos SET playlist_id='10000000-0000-0000-0000-000000000002'
WHERE playlist_id='10000000-0000-0000-0000-000000000001' AND video_id='00000000-0000-0000-0000-000000000002';
DO $test$
BEGIN
  IF lab_private.reconcile_durations(100) <> 2 THEN RAISE EXCEPTION 'move must enqueue both collections'; END IF;
  IF EXISTS (SELECT 1 FROM public.playlists p WHERE p.total_duration_seconds IS DISTINCT FROM
    (SELECT coalesce(sum(v.duration_seconds),0) FROM public.playlist_videos pv JOIN public.videos v ON v.id=pv.video_id WHERE pv.playlist_id=p.id)
    OR p.video_count IS DISTINCT FROM (SELECT count(*) FROM public.playlist_videos pv WHERE pv.playlist_id=p.id))
  THEN RAISE EXCEPTION 'aggregate mismatch after move'; END IF;
END $test$;
