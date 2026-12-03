-- Migration candidate. NOT a deployed migration. Validate in isolated PostgreSQL first.
-- Atomic reorder of a complete, explicitly supplied snapshot; no service-role bypass.
CREATE OR REPLACE FUNCTION public.reorder_collection_videos(
  p_playlist_id uuid,
  p_expected_video_ids uuid[],
  p_ordered_video_ids uuid[]
) RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_current uuid[];
  v_changed integer;
  v_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.playlists p
    WHERE p.id = p_playlist_id AND (
      p.author_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.playlist_collaborators pc
        WHERE pc.playlist_id = p.id AND pc.user_id = auth.uid() AND pc.role = 'editor'
      )
      OR (public.is_facodi_playlist(p.is_ordered, p.course_code, p.unit_code)
          AND public.current_profile_can_manage_facodi_playlist())
    )
  ) THEN
    RAISE EXCEPTION 'Collection editing is not permitted' USING ERRCODE = '42501';
  END IF;

  IF p_expected_video_ids IS NULL OR p_ordered_video_ids IS NULL
     OR cardinality(p_expected_video_ids) <> cardinality(p_ordered_video_ids)
     OR coalesce(array_ndims(p_expected_video_ids), 1) <> 1
     OR coalesce(array_ndims(p_ordered_video_ids), 1) <> 1 THEN
    RAISE EXCEPTION 'Invalid collection order' USING ERRCODE = '22023';
  END IF;
  IF array_position(p_expected_video_ids, NULL::uuid) IS NOT NULL
     OR array_position(p_ordered_video_ids, NULL::uuid) IS NOT NULL THEN
    RAISE EXCEPTION 'Invalid collection order' USING ERRCODE = '22023';
  END IF;

  -- Serialize calls to this RPC per collection. Existing legacy writers do not
  -- yet use this advisory lock; do not claim global isolation from those writers.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_playlist_id::text, 0));
  -- Lock visible existing rows in a deterministic order.
  PERFORM pv.video_id FROM public.playlist_videos pv
    WHERE pv.playlist_id = p_playlist_id ORDER BY pv.video_id FOR UPDATE;
  SELECT coalesce(array_agg(pv.video_id ORDER BY pv.position, pv.video_id), ARRAY[]::uuid[])
    INTO v_current FROM public.playlist_videos pv WHERE pv.playlist_id = p_playlist_id;

  IF v_current IS DISTINCT FROM p_expected_video_ids THEN
    RAISE EXCEPTION 'Collection changed; reload before reordering' USING ERRCODE = '40001';
  END IF;
  v_count := cardinality(v_current);
  IF (SELECT count(DISTINCT id) FROM unnest(p_ordered_video_ids) AS ids(id)) <> v_count
     OR NOT (p_ordered_video_ids @> v_current AND v_current @> p_ordered_video_ids) THEN
    RAISE EXCEPTION 'Order must contain each existing video exactly once' USING ERRCODE = '22023';
  END IF;

  UPDATE public.playlist_videos pv
     SET position = (ordered.ordinality - 1)::integer
    FROM unnest(p_ordered_video_ids) WITH ORDINALITY AS ordered(video_id, ordinality)
   WHERE pv.playlist_id = p_playlist_id AND pv.video_id = ordered.video_id;
  GET DIAGNOSTICS v_changed = ROW_COUNT;
  IF v_changed <> v_count THEN
    RAISE EXCEPTION 'Collection changed or write was denied' USING ERRCODE = '40001';
  END IF;
  RETURN v_changed;
END;
$function$;
REVOKE ALL ON FUNCTION public.reorder_collection_videos(uuid, uuid[], uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_collection_videos(uuid, uuid[], uuid[]) TO authenticated;
