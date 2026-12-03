-- Production-shaped subset for periodic reconciliation: UUID identities, separate membership primary key,
-- exact pair uniqueness, nullable durations and FACODI authorization check.
-- This is NOT a copy of the complete production schema.
CREATE TABLE public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  duration_seconds integer,
  thumbnail_url text,
  playlist_add_count integer NOT NULL DEFAULT 0
);
CREATE TABLE public.playlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_count integer DEFAULT 0,
  total_duration_seconds integer DEFAULT 0,
  thumbnail_url text,
  is_ordered boolean,
  course_code text,
  unit_code text
);
CREATE TABLE public.playlist_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id uuid REFERENCES public.playlists(id),
  video_id uuid REFERENCES public.videos(id),
  position integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE (playlist_id,video_id)
);
CREATE INDEX idx_playlist_videos_video_id ON public.playlist_videos(video_id);
CREATE INDEX idx_playlist_videos_position ON public.playlist_videos(playlist_id,position);
-- Model the actual privileged postgres execution path and the denied
-- authenticated role without copying production profiles or authentication data.
CREATE FUNCTION public.prevent_unauthorized_facodi_playlist_write()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public', 'pg_temp'
AS $fn$
BEGIN
  IF (coalesce(NEW.is_ordered,false) OR nullif(btrim(coalesce(NEW.course_code,'')),'') IS NOT NULL
      OR nullif(btrim(coalesce(NEW.unit_code,'')),'') IS NOT NULL)
     AND current_user NOT IN ('postgres','supabase_admin') THEN
    RAISE EXCEPTION 'FACODI fixture authorization denied' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER playlists_prevent_unauthorized_facodi_write
BEFORE INSERT OR UPDATE ON public.playlists
FOR EACH ROW EXECUTE FUNCTION public.prevent_unauthorized_facodi_playlist_write();
CREATE FUNCTION public._videos_after_thumbnail_update_refresh_playlists()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp'
AS $$ BEGIN RETURN NEW; END $$;
REVOKE EXECUTE ON FUNCTION public._videos_after_thumbnail_update_refresh_playlists() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._videos_after_thumbnail_update_refresh_playlists() TO service_role;
CREATE TRIGGER videos_after_thumbnail_update_refresh_playlists
AFTER UPDATE OF thumbnail_url,duration_seconds ON public.videos
FOR EACH ROW EXECUTE FUNCTION public._videos_after_thumbnail_update_refresh_playlists();
CREATE FUNCTION public.update_playlist_derived_fields(p_playlist_id uuid)
RETURNS void LANGUAGE plpgsql SET search_path TO 'public','pg_temp'
AS $fn$
BEGIN
  UPDATE public.playlists p SET video_count=a.n,total_duration_seconds=a.seconds,
    thumbnail_url=(SELECT v.thumbnail_url FROM public.playlist_videos pv JOIN public.videos v ON v.id=pv.video_id
      WHERE pv.playlist_id=p_playlist_id ORDER BY coalesce(pv.position,0),pv.created_at LIMIT 1)
  FROM (SELECT count(*)::integer n,coalesce(sum(v.duration_seconds),0)::integer seconds
    FROM public.playlist_videos pv JOIN public.videos v ON v.id=pv.video_id WHERE pv.playlist_id=p_playlist_id) a
  WHERE p.id=p_playlist_id;
END;
$fn$;
CREATE FUNCTION public._playlist_videos_after_change_refresh_playlist()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp'
AS $$ BEGIN
  PERFORM public.update_playlist_derived_fields(coalesce(NEW.playlist_id,OLD.playlist_id));
  RETURN coalesce(NEW,OLD);
END $$;
REVOKE EXECUTE ON FUNCTION public._playlist_videos_after_change_refresh_playlist() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._playlist_videos_after_change_refresh_playlist() TO service_role;
CREATE TRIGGER playlist_videos_after_change_refresh_playlist AFTER INSERT OR UPDATE OR DELETE ON public.playlist_videos
FOR EACH ROW EXECUTE FUNCTION public._playlist_videos_after_change_refresh_playlist();
CREATE FUNCTION public.fixture_video_membership_count()
RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  IF TG_OP='INSERT' THEN
    UPDATE public.videos SET playlist_add_count=playlist_add_count+1 WHERE id=NEW.video_id;
    RETURN NEW;
  ELSE
    UPDATE public.videos SET playlist_add_count=greatest(playlist_add_count-1,0) WHERE id=OLD.video_id;
    RETURN OLD;
  END IF;
END $$;
CREATE TRIGGER on_playlist_video_added AFTER INSERT ON public.playlist_videos FOR EACH ROW EXECUTE FUNCTION public.fixture_video_membership_count();
CREATE TRIGGER on_playlist_video_removed AFTER DELETE ON public.playlist_videos FOR EACH ROW EXECUTE FUNCTION public.fixture_video_membership_count();

INSERT INTO public.videos(id,duration_seconds,thumbnail_url) VALUES
 ('00000000-0000-0000-0000-000000000001',NULL,'a'),
 ('00000000-0000-0000-0000-000000000002',120,'b');
INSERT INTO public.playlists(id,is_ordered,course_code,unit_code) VALUES
 ('10000000-0000-0000-0000-000000000001',true,'LESTI','fixture'),
 ('10000000-0000-0000-0000-000000000002',false,NULL,NULL);
INSERT INTO public.playlist_videos(playlist_id,video_id,position) VALUES
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',0),
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002',1),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001',0);
UPDATE public.playlists SET thumbnail_url='editorial-cover';
