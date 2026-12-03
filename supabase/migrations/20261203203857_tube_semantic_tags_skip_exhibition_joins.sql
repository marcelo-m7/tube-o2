SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
-- Preserve invoker RLS, function signature, grants, ranking and output.
CREATE OR REPLACE FUNCTION public.list_video_semantic_tags(p_limit integer DEFAULT 200)
RETURNS TABLE(tag text, video_count bigint)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
  with latest_enrichment as (
    select distinct on (ae.video_id) ae.video_id, ae.semantic_tags
    from public.ai_enrichments ae
    where ae.semantic_tags is not null and cardinality(ae.semantic_tags)>0
    order by ae.video_id, ae.reprocessed_at desc nulls last, ae.created_at desc nulls last, ae.id desc
  ), expanded as (
    select trim(raw_tag) as tag, le.video_id
    from latest_enrichment le cross join unnest(le.semantic_tags) as raw_tag
  )
  select e.tag, count(distinct e.video_id)::bigint as video_count
  from expanded e
  join public.videos v on v.id=e.video_id
  where e.tag <> ''
  group by e.tag
  order by video_count desc,e.tag asc
  limit greatest(coalesce(p_limit,200),1);
$function$;
