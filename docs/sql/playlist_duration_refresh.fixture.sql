-- Disposable fixture: matches only the relevant columns and existing ACL.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE TABLE public.videos (
  id integer PRIMARY KEY,
  duration_seconds integer,
  thumbnail_url text,
  title text
);
CREATE TABLE public.playlists (
  id integer PRIMARY KEY,
  total_duration_seconds integer,
  video_count integer,
  thumbnail_url text,
  is_public boolean
);
CREATE TABLE public.playlist_videos (
  playlist_id integer REFERENCES public.playlists(id),
  video_id integer REFERENCES public.videos(id),
  position integer,
  PRIMARY KEY (playlist_id, video_id)
);
CREATE FUNCTION public._videos_after_thumbnail_update_refresh_playlists()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$ BEGIN
  IF OLD.thumbnail_url IS DISTINCT FROM NEW.thumbnail_url THEN
    UPDATE public.playlists p SET thumbnail_url = NEW.thumbnail_url
    WHERE p.id IN (SELECT pv.playlist_id FROM public.playlist_videos pv
      WHERE pv.video_id = NEW.id AND pv.position = 0);
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public._videos_after_thumbnail_update_refresh_playlists() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._videos_after_thumbnail_update_refresh_playlists() TO service_role;
CREATE TRIGGER videos_after_thumbnail_update_refresh_playlists
AFTER UPDATE OF thumbnail_url, duration_seconds ON public.videos
FOR EACH ROW EXECUTE FUNCTION public._videos_after_thumbnail_update_refresh_playlists();
INSERT INTO public.videos VALUES (1,NULL,'a','one'),(2,120,'b','two'),(3,60,'c','three'),(4,NULL,'d','orphan');
INSERT INTO public.playlists VALUES (1,120,2,'editorial-cover',true),(2,60,2,'private-cover',false),(3,60,1,'unrelated-cover',true);
INSERT INTO public.playlist_videos VALUES (1,1,1),(1,2,2),(2,1,0),(2,3,1),(3,3,0);
