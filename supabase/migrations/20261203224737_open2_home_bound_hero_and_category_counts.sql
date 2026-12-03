set local lock_timeout='2s';
do $migration$
declare d text;
declare old_categories text := $s$FROM v_video_exhibition video
                  WHERE video.category_id = category.id$s$;
declare old_hero text := $s$WHERE v_video_exhibition.thumbnail_url IS NOT NULL AND v_video_exhibition.thumbnail_url <> ''::text$s$;
begin
 d:=pg_get_viewdef('public.v_home_exhibition'::regclass,true);
 if position(old_categories in d)=0 or position(old_hero in d)=0 then
   raise exception 'Unexpected home view definition';
 end if;
 d:=replace(d,old_categories,$s$FROM public.videos video
                  WHERE video.category_id = category.id$s$);
 d:=replace(d,old_hero,old_hero || $s$
                  AND v_video_exhibition.id IN (SELECT ranked.id FROM public.videos ranked WHERE ranked.thumbnail_url IS NOT NULL AND ranked.thumbnail_url <> ''::text ORDER BY ranked.is_featured DESC, ranked.view_count DESC NULLS LAST, ranked.created_at DESC LIMIT 8)$s$);
 execute 'CREATE OR REPLACE VIEW public.v_home_exhibition WITH (security_invoker=true) AS ' || d;
end;
$migration$;
notify pgrst,'reload schema';
