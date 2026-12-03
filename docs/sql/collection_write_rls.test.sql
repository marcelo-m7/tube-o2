\set ON_ERROR_STOP on
-- Run after candidate policies; roll back all fixture modifications.
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000003',true);
DO $$
DECLARE
 p uuid := '10000000-0000-0000-0000-000000000001';
 academic uuid := '10000000-0000-0000-0000-000000000002';
 other uuid := '10000000-0000-0000-0000-000000000003';
 a uuid := '30000000-0000-0000-0000-000000000001';
 d uuid := '30000000-0000-0000-0000-000000000004';
 n integer;
BEGIN
 IF (SELECT count(*) FROM public.playlist_videos WHERE playlist_id=p) <> 3 THEN RAISE EXCEPTION 'viewer lost read access'; END IF;
 UPDATE public.playlist_videos SET position=999 WHERE playlist_id=p AND video_id=a;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 0 THEN RAISE EXCEPTION 'viewer updated row'; END IF;
 DELETE FROM public.playlist_videos WHERE playlist_id=p AND video_id=a;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 0 THEN RAISE EXCEPTION 'viewer deleted row'; END IF;
 BEGIN
   INSERT INTO public.playlist_videos VALUES(p,d,3);
   RAISE EXCEPTION 'viewer inserted row';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000004',true);
 UPDATE public.playlist_videos SET position=999 WHERE playlist_id=academic AND video_id=a;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 0 THEN RAISE EXCEPTION 'unrelated user updated public collection'; END IF;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',true);
 INSERT INTO public.playlist_videos VALUES(p,d,3);
 UPDATE public.playlist_videos SET position=4 WHERE playlist_id=p AND video_id=d;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 1 THEN RAISE EXCEPTION 'editor update denied'; END IF;
 BEGIN
   UPDATE public.playlist_videos SET playlist_id=other WHERE playlist_id=p AND video_id=d;
   RAISE EXCEPTION 'cross-collection write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 DELETE FROM public.playlist_videos WHERE playlist_id=p AND video_id=d;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 1 THEN RAISE EXCEPTION 'editor delete denied'; END IF;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
 INSERT INTO public.playlist_videos VALUES(p,d,3);
 UPDATE public.playlist_videos SET position=4 WHERE playlist_id=p AND video_id=d;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 1 THEN RAISE EXCEPTION 'owner update denied'; END IF;
 DELETE FROM public.playlist_videos WHERE playlist_id=p AND video_id=d;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 1 THEN RAISE EXCEPTION 'owner delete denied'; END IF;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000005',true);
 INSERT INTO public.playlist_videos VALUES(academic,d,3);
 UPDATE public.playlist_videos SET position=4 WHERE playlist_id=academic AND video_id=d;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 1 THEN RAISE EXCEPTION 'FACODI editor update denied'; END IF;
 DELETE FROM public.playlist_videos WHERE playlist_id=academic AND video_id=d;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 1 THEN RAISE EXCEPTION 'FACODI editor delete denied'; END IF;
END $$;
ROLLBACK;
SELECT 'direct-write RLS assertions passed' AS result;
