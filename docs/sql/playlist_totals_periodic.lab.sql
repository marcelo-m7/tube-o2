-- EXPERIMENT: disposable PostgreSQL fixture only, NOT a migration.
-- Scheduled repair alternative: no new event table, no writer trigger changes.
CREATE SCHEMA lab_repair;
REVOKE ALL ON SCHEMA lab_repair FROM PUBLIC, anon, authenticated;
CREATE FUNCTION lab_repair.reconcile_playlist_totals(batch_size integer DEFAULT 100)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER
SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE selected_ids public.playlists.id%TYPE[];
  changed integer;
BEGIN
  IF batch_size IS NULL OR batch_size NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'invalid batch size';
  END IF;
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'requires READ COMMITTED';
  END IF;
  -- Discover discrepancies; skip locked rows instead of waiting for writers.
  SELECT array_agg(id) INTO selected_ids FROM (
    SELECT p.id FROM public.playlists p
    CROSS JOIN LATERAL (
      SELECT count(*)::integer n,coalesce(sum(v.duration_seconds),0)::integer seconds
      FROM public.playlist_videos pv JOIN public.videos v ON v.id=pv.video_id
      WHERE pv.playlist_id=p.id
    ) a
    WHERE p.video_count IS DISTINCT FROM a.n OR p.total_duration_seconds IS DISTINCT FROM a.seconds
    ORDER BY p.id LIMIT batch_size FOR NO KEY UPDATE OF p SKIP LOCKED
  ) candidates;
  IF selected_ids IS NULL THEN RETURN 0; END IF;
  -- New snapshot after acquiring locks. Never lock video/membership rows.
  -- Later concurrent changes are repaired on subsequent runs.
  UPDATE public.playlists p SET video_count=a.n,total_duration_seconds=a.seconds
  FROM (
    SELECT p2.id,count(pv.video_id)::integer n,coalesce(sum(v.duration_seconds),0)::integer seconds
    FROM public.playlists p2 LEFT JOIN public.playlist_videos pv ON pv.playlist_id=p2.id
    LEFT JOIN public.videos v ON v.id=pv.video_id
    WHERE p2.id=ANY(selected_ids) GROUP BY p2.id
  ) a
  WHERE p.id=a.id AND (p.video_count IS DISTINCT FROM a.n OR p.total_duration_seconds IS DISTINCT FROM a.seconds);
  GET DIAGNOSTICS changed=ROW_COUNT;
  RETURN changed;
END
$fn$;
REVOKE ALL ON FUNCTION lab_repair.reconcile_playlist_totals(integer) FROM PUBLIC, anon, authenticated;
