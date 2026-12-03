-- EXPERIMENT ONLY, disposable fixture; not a migration.
-- Append-only events have no FK or uniqueness constraint on playlist/video IDs:
-- writers must not contend with an aggregate worker or other event producers.
CREATE SCHEMA lab_private;
REVOKE ALL ON SCHEMA lab_private FROM PUBLIC, anon, authenticated;
CREATE TABLE lab_private.duration_events (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  playlist_id integer,
  video_id integer,
  CHECK ((playlist_id IS NULL) <> (video_id IS NULL))
);
REVOKE ALL ON lab_private.duration_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._videos_after_thumbnail_update_refresh_playlists()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
BEGIN
  IF OLD.duration_seconds IS DISTINCT FROM NEW.duration_seconds THEN
    INSERT INTO lab_private.duration_events(video_id) VALUES(NEW.id);
  END IF;
  IF OLD.thumbnail_url IS DISTINCT FROM NEW.thumbnail_url THEN
    UPDATE public.playlists p SET thumbnail_url=NEW.thumbnail_url
    WHERE EXISTS (SELECT 1 FROM public.playlist_videos pv
      WHERE pv.playlist_id=p.id AND pv.video_id=NEW.id AND pv.position=0);
  END IF;
  RETURN NEW;
END;
$fn$;

-- Preserve existing membership behavior from the previous candidate; additionally
-- record affected collections to cover concurrent first/last membership changes.
CREATE FUNCTION lab_private.enqueue_membership()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'pg_temp'
AS $fn$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    INSERT INTO lab_private.duration_events(playlist_id) VALUES(OLD.playlist_id);
  END IF;
  IF TG_OP <> 'DELETE' THEN
    IF TG_OP = 'INSERT' THEN
      INSERT INTO lab_private.duration_events(playlist_id) VALUES(NEW.playlist_id);
    ELSIF NEW.playlist_id IS DISTINCT FROM OLD.playlist_id THEN
      INSERT INTO lab_private.duration_events(playlist_id) VALUES(NEW.playlist_id);
    END IF;
  END IF;
  RETURN COALESCE(NEW,OLD);
END;
$fn$;
REVOKE ALL ON FUNCTION lab_private.enqueue_membership() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER lab_enqueue_membership AFTER INSERT OR UPDATE OR DELETE ON public.playlist_videos
FOR EACH ROW EXECUTE FUNCTION lab_private.enqueue_membership();

-- Invoke in a dedicated READ COMMITTED transaction, never inside a content writer.
-- Lock only event rows and playlist rows, not videos or memberships.
-- Delete precisely the claimed events, atomically with the refresh. New events
-- remain queued even when generated during the worker's snapshot.
CREATE FUNCTION lab_private.reconcile_durations(batch_size integer DEFAULT 100)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'pg_catalog', 'pg_temp'
AS $fn$
DECLARE claimed bigint[]; affected integer[]; n integer;
BEGIN
  IF batch_size IS NULL OR batch_size NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'invalid batch size'; END IF;
  IF current_setting('transaction_isolation') <> 'read committed' THEN RAISE EXCEPTION 'requires READ COMMITTED'; END IF;
  SELECT array_agg(event_id) INTO claimed FROM (
    SELECT event_id FROM lab_private.duration_events ORDER BY event_id
    LIMIT batch_size FOR UPDATE SKIP LOCKED
  ) e;
  IF claimed IS NULL THEN RETURN 0; END IF;
  SELECT array_agg(DISTINCT playlist_id) INTO affected FROM (
    SELECT e.playlist_id FROM lab_private.duration_events e WHERE e.event_id=ANY(claimed) AND e.playlist_id IS NOT NULL
    UNION
    SELECT pv.playlist_id FROM lab_private.duration_events e
    JOIN public.playlist_videos pv ON pv.video_id=e.video_id WHERE e.event_id=ANY(claimed)
  ) p;
  PERFORM p.id FROM public.playlists p WHERE p.id=ANY(affected)
    ORDER BY p.id FOR NO KEY UPDATE OF p;
  UPDATE public.playlists p SET total_duration_seconds=a.seconds
  FROM (SELECT p2.id,COALESCE(sum(v.duration_seconds),0)::integer seconds
    FROM public.playlists p2 LEFT JOIN public.playlist_videos pv ON pv.playlist_id=p2.id
    LEFT JOIN public.videos v ON v.id=pv.video_id WHERE p2.id=ANY(affected)
    GROUP BY p2.id) a
  WHERE p.id=a.id AND p.total_duration_seconds IS DISTINCT FROM a.seconds;
  DELETE FROM lab_private.duration_events WHERE event_id=ANY(claimed);
  GET DIAGNOSTICS n=ROW_COUNT;
  RETURN n;
END;
$fn$;
REVOKE ALL ON FUNCTION lab_private.reconcile_durations(integer) FROM PUBLIC, anon, authenticated;
