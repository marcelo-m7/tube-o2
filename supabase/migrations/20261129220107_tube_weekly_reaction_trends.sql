-- Public daily aggregates, never voter identities. Seven UTC calendar dates.
lock table public.video_reactions in share row exclusive mode;
revoke insert on public.video_reactions from authenticated;
grant insert(video_id,user_id,reaction) on public.video_reactions to authenticated;
create table public.video_reaction_daily (
 video_id uuid not null references public.videos(id) on delete cascade,
 reaction text not null check(reaction in ('funny','iconic','surprising')),
 vote_day date not null,
 total bigint not null check(total >= 0),
 primary key(video_id,reaction,vote_day)
);
alter table public.video_reaction_daily enable row level security;
revoke all on public.video_reaction_daily from public,anon,authenticated;
grant select on public.video_reaction_daily to anon,authenticated;
create policy video_reaction_daily_read on public.video_reaction_daily for select to anon,authenticated using (exists(select 1 from public.videos v where v.id=video_id));
create index video_reaction_daily_window_idx on public.video_reaction_daily(reaction,vote_day);
insert into public.video_reaction_daily(video_id,reaction,vote_day,total)
select video_id,reaction,(created_at at time zone 'UTC')::date,count(*) from public.video_reactions group by 1,2,3;
create function private.sync_video_reaction_daily() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  insert into public.video_reaction_daily(video_id,reaction,vote_day,total)
  values(new.video_id,new.reaction,(new.created_at at time zone 'UTC')::date,1)
  on conflict(video_id,reaction,vote_day) do update set total=public.video_reaction_daily.total+1;
  return new;
 end if;
 update public.video_reaction_daily set total=total-1
 where video_id=old.video_id and reaction=old.reaction and vote_day=(old.created_at at time zone 'UTC')::date and total>0;
 return old;
end $$;
revoke all on function private.sync_video_reaction_daily() from public,anon,authenticated;
create trigger video_reactions_sync_daily after insert or delete on public.video_reactions for each row execute function private.sync_video_reaction_daily();
create view public.v_video_reaction_weekly with (security_invoker=true) as
select video_id,reaction,sum(total)::bigint as total from public.video_reaction_daily
where vote_day between (now() at time zone 'UTC')::date-6 and (now() at time zone 'UTC')::date
group by video_id,reaction having sum(total)>0;
revoke all on public.v_video_reaction_weekly from public,anon,authenticated;
grant select on public.v_video_reaction_weekly to anon,authenticated;
