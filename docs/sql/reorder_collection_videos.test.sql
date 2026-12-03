\set ON_ERROR_STOP on
-- Run only against the disposable fixture database.
DO $$ BEGIN
 IF has_function_privilege('anon','public.reorder_collection_videos(uuid,uuid[],uuid[])','EXECUTE') THEN RAISE EXCEPTION 'anon has execute'; END IF;
 IF NOT has_function_privilege('authenticated','public.reorder_collection_videos(uuid,uuid[],uuid[])','EXECUTE') THEN RAISE EXCEPTION 'authenticated lacks execute'; END IF;
END $$;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',false);
DO $$
DECLARE
 p uuid := '10000000-0000-0000-0000-000000000001';
 a uuid := '30000000-0000-0000-0000-000000000001';
 b uuid := '30000000-0000-0000-0000-000000000002';
 c uuid := '30000000-0000-0000-0000-000000000003';
 original uuid[] := ARRAY[a,b,c];
 desired uuid[] := ARRAY[c,b,a];
 n integer;
BEGIN
 n := public.reorder_collection_videos(p,original,desired);
 IF n <> 3 OR (SELECT array_agg(video_id ORDER BY position) FROM public.playlist_videos WHERE playlist_id=p) IS DISTINCT FROM desired THEN RAISE EXCEPTION 'owner reorder failed'; END IF;
 IF (SELECT array_agg(position ORDER BY position) FROM public.playlist_videos WHERE playlist_id=p) IS DISTINCT FROM ARRAY[0,1,2] THEN RAISE EXCEPTION 'positions not contiguous'; END IF;
 BEGIN
   PERFORM public.reorder_collection_videos(p,original,ARRAY[b,a,c]);
   RAISE EXCEPTION 'stale order accepted';
 EXCEPTION WHEN serialization_failure THEN NULL; END;
 BEGIN
   PERFORM public.reorder_collection_videos(p,desired,ARRAY[a,a,b]);
   RAISE EXCEPTION 'duplicate accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
   PERFORM public.reorder_collection_videos(p,desired,ARRAY[a,b,'40000000-0000-0000-0000-000000000001'::uuid]);
   RAISE EXCEPTION 'foreign id accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
   PERFORM public.reorder_collection_videos(p,desired,ARRAY[a,b,NULL::uuid]);
   RAISE EXCEPTION 'null accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
   PERFORM public.reorder_collection_videos(p,desired,ARRAY[a,b]);
   RAISE EXCEPTION 'missing id accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
   PERFORM public.reorder_collection_videos(p,desired,ARRAY[ARRAY[a,b,c]]);
   RAISE EXCEPTION 'multidimensional array accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM set_config('test.fail_update','yes',true);
 BEGIN
   PERFORM public.reorder_collection_videos(p,desired,original);
   RAISE EXCEPTION 'expected trigger failure' USING ERRCODE='XX000';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'synthetic trigger failure' THEN RAISE; END IF;
 END;
 PERFORM set_config('test.fail_update','no',true);
 IF (SELECT array_agg(video_id ORDER BY position) FROM public.playlist_videos WHERE playlist_id=p) IS DISTINCT FROM desired THEN RAISE EXCEPTION 'partial writes survived'; END IF;
 IF public.reorder_collection_videos('10000000-0000-0000-0000-000000000003',ARRAY[]::uuid[],ARRAY[]::uuid[]) <> 0 THEN RAISE EXCEPTION 'empty playlist failed'; END IF;

 PERFORM set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000003',true);
 BEGIN
   PERFORM public.reorder_collection_videos(p,desired,original);
   RAISE EXCEPTION 'viewer allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000004',true);
 BEGIN
   PERFORM public.reorder_collection_videos(p,desired,original);
   RAISE EXCEPTION 'unrelated user allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',true);
 IF public.reorder_collection_videos(p,desired,original) <> 3 THEN RAISE EXCEPTION 'editor denied'; END IF;
 PERFORM set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000005',true);
 IF public.reorder_collection_videos('10000000-0000-0000-0000-000000000002',original,desired) <> 3 THEN RAISE EXCEPTION 'FACODI editor denied'; END IF;
END $$;
RESET ROLE;
SELECT 'collection ordering SQL assertions passed' AS result;
