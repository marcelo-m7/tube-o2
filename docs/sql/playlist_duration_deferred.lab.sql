-- EXPERIMENT ONLY: never apply directly to production.
-- Defers duration aggregation, not thumbnail updates. It tests a narrower
-- duration-only inversion, not arbitrary mixed writers or playlist lock order.
CREATE OR REPLACE FUNCTION public._videos_after_thumbnail_update_refresh_playlists()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
BEGIN
  IF OLD.thumbnail_url IS DISTINCT FROM NEW.thumbnail_url THEN
    UPDATE public.playlists p SET thumbnail_url=NEW.thumbnail_url
    WHERE EXISTS (SELECT 1 FROM public.playlist_videos pv
      WHERE pv.playlist_id=p.id AND pv.video_id=NEW.id AND pv.position=0);
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE FUNCTION public.lab_deferred_duration_refresh()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
BEGIN
  PERFORM p.id FROM public.playlists p
  WHERE EXISTS (SELECT 1 FROM public.playlist_videos pv
    WHERE pv.playlist_id=p.id AND pv.video_id=NEW.id)
  ORDER BY p.id FOR NO KEY UPDATE OF p;
  UPDATE public.playlists p SET total_duration_seconds=a.seconds
  FROM (SELECT pv.playlist_id,COALESCE(sum(v.duration_seconds),0)::integer seconds
    FROM public.playlist_videos pv JOIN public.videos v ON v.id=pv.video_id
    WHERE pv.playlist_id IN (SELECT m.playlist_id FROM public.playlist_videos m WHERE m.video_id=NEW.id)
    GROUP BY pv.playlist_id) a
  WHERE p.id=a.playlist_id AND p.total_duration_seconds IS DISTINCT FROM a.seconds;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.lab_deferred_duration_refresh() FROM PUBLIC, anon, authenticated;
CREATE CONSTRAINT TRIGGER lab_deferred_duration_refresh
AFTER UPDATE ON public.videos
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW WHEN (OLD.duration_seconds IS DISTINCT FROM NEW.duration_seconds)
EXECUTE FUNCTION public.lab_deferred_duration_refresh();
