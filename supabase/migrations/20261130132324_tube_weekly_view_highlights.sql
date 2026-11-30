create table public.video_weekly_view_highlights (
 video_id uuid primary key references public.videos(id) on delete cascade,
 total bigint not null check(total >= 3),
 window_end date not null,
 refreshed_at timestamptz not null default now()
);
alter table public.video_weekly_view_highlights enable row level security;
revoke all on public.video_weekly_view_highlights from public,anon,authenticated;
grant select on public.video_weekly_view_highlights to anon,authenticated;
create policy video_weekly_view_highlights_read on public.video_weekly_view_highlights for select to anon,authenticated
using (window_end=(now() at time zone 'UTC')::date and refreshed_at>=now()-interval '2 hours' and exists(select 1 from public.videos v where v.id=video_id));
create function private.refresh_tube_weekly_view_highlights() returns void language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtext('tube-weekly-view-highlights'));
 delete from public.video_weekly_view_highlights;
 insert into public.video_weekly_view_highlights(video_id,total,window_end,refreshed_at)
 select e.video_id,count(*)::bigint,(now() at time zone 'UTC')::date,now()
 from public.video_view_events e join public.videos v on v.id=e.video_id
 where e.viewed_on between (now() at time zone 'UTC')::date-6 and (now() at time zone 'UTC')::date
 and (e.user_id is not null or nullif(btrim(e.session_id),'') is not null)
 and nullif(btrim(v.title),'') is not null and btrim(v.title)<>v.youtube_id and v.channel_name<>'Tube O2 smoke test'
 group by e.video_id
 having count(distinct case when e.user_id is not null then 'u:'||e.user_id::text else 's:'||e.session_id end)>=3
 order by count(*) desc,e.video_id limit 30;
end $$;
revoke all on function private.refresh_tube_weekly_view_highlights() from public,anon,authenticated;
select private.refresh_tube_weekly_view_highlights();
select cron.schedule('tube-weekly-view-highlights','37 * * * *','select private.refresh_tube_weekly_view_highlights();');
