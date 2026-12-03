-- Candidate for isolated PostgreSQL validation; not a deployable migration.
-- Retain the existing trigger identity, owner, ACL and thumbnail behavior.
CREATE OR REPLACE FUNCTION public._videos_after_thumbnail_update_refresh_playlists()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF OLD.duration_seconds IS DISTINCT FROM NEW.duration_seconds THEN
    -- Serialize concurrent duration changes touching the same playlists before
    -- taking the aggregation snapshot. Never acquire stronger FK-conflicting locks.
    PERFORM p.id
    FROM public.playlists p
    WHERE EXISTS (
      SELECT 1 FROM public.playlist_videos pv
      WHERE pv.playlist_id = p.id AND pv.video_id = NEW.id
    )
    ORDER BY p.id
    FOR NO KEY UPDATE OF p;

    UPDATE public.playlists p
    SET total_duration_seconds = a.seconds
    FROM (
      SELECT pv.playlist_id, COALESCE(SUM(v.duration_seconds), 0)::integer AS seconds
      FROM public.playlist_videos pv
      JOIN public.videos v ON v.id = pv.video_id
      WHERE pv.playlist_id IN (
        SELECT member.playlist_id FROM public.playlist_videos member
        WHERE member.video_id = NEW.id
      )
      GROUP BY pv.playlist_id
    ) a
    WHERE p.id = a.playlist_id
      AND p.total_duration_seconds IS DISTINCT FROM a.seconds;
  END IF;

  IF OLD.thumbnail_url IS DISTINCT FROM NEW.thumbnail_url THEN
    UPDATE public.playlists p
    SET thumbnail_url = NEW.thumbnail_url
    WHERE p.id IN (
      SELECT DISTINCT pv.playlist_id
      FROM public.playlist_videos pv
      WHERE pv.video_id = NEW.id AND pv.position = 0
    );
  END IF;

  RETURN NEW;
END;
$function$;

-- The existing INSERT/DELETE counter triggers lock the video row first.
-- For identity-changing UPDATEs acquire equivalent video locks before
-- playlist locks. A position-only edit need not lock a video.
CREATE OR REPLACE FUNCTION public._playlist_videos_after_change_refresh_playlist()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  old_playlist public.playlists.id%TYPE;
  new_playlist public.playlists.id%TYPE;
  affected_playlist public.playlists.id%TYPE;
BEGIN
  IF TG_OP <> 'INSERT' THEN old_playlist := OLD.playlist_id; END IF;
  IF TG_OP <> 'DELETE' THEN new_playlist := NEW.playlist_id; END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.playlist_id IS DISTINCT FROM NEW.playlist_id
      OR OLD.video_id IS DISTINCT FROM NEW.video_id THEN
      PERFORM v.id FROM public.videos v
      WHERE v.id IN (OLD.video_id, NEW.video_id)
      ORDER BY v.id FOR NO KEY UPDATE OF v;
    END IF;
  END IF;

  -- Lock before invoking the existing aggregation helper, so the helper's
  -- snapshot at READ COMMITTED includes the preceding committed writer.
  PERFORM p.id FROM public.playlists p
  WHERE p.id IN (old_playlist, new_playlist)
  ORDER BY p.id FOR NO KEY UPDATE OF p;

  FOR affected_playlist IN
    SELECT p.id FROM public.playlists p
    WHERE p.id IN (old_playlist, new_playlist)
    ORDER BY p.id
  LOOP
    PERFORM public.update_playlist_derived_fields(affected_playlist);
  END LOOP;
  RETURN COALESCE(NEW, OLD);
END;
$function$;
