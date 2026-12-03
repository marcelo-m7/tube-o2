set local lock_timeout='2s';
CREATE OR REPLACE FUNCTION public.list_video_semantic_tags(p_limit integer DEFAULT 200)
 RETURNS TABLE(tag text, video_count bigint)
 LANGUAGE sql
 STABLE
 SECURITY INVOKER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with latest_enrichment as (
    select distinct on (ae.video_id) ae.video_id, ae.semantic_tags
    from public.ai_enrichments ae
    where ae.semantic_tags is not null and cardinality(ae.semantic_tags)>0
    order by ae.video_id, ae.reprocessed_at desc nulls last, ae.created_at desc nulls last, ae.id desc
  )
  select e.tag, count(*)::bigint as video_count
  from latest_enrichment le
  join public.videos v on v.id=le.video_id
  cross join lateral (
    select distinct trim(raw_tag) as tag
    from unnest(le.semantic_tags) raw_tag
    where trim(raw_tag) <> ''
  ) e
  group by e.tag
  order by video_count desc,e.tag asc
  limit greatest(coalesce(p_limit,200),1);
$function$;
notify pgrst,'reload schema';
