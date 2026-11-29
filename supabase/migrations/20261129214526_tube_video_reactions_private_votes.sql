-- Reactions are independent from favorites. Public totals never expose voter identities.
create table public.video_reactions (
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('funny','iconic','surprising')),
  created_at timestamptz not null default now(),
  primary key (video_id,user_id,reaction)
);
create index video_reactions_user_id_idx on public.video_reactions(user_id);
create table public.video_reaction_totals (
  video_id uuid not null references public.videos(id) on delete cascade,
  reaction text not null check (reaction in ('funny','iconic','surprising')),
  total bigint not null default 0 check (total >= 0),
  primary key (video_id,reaction)
);
alter table public.video_reactions enable row level security;
alter table public.video_reaction_totals enable row level security;
revoke all on public.video_reactions,public.video_reaction_totals from public,anon,authenticated;
grant select,insert,delete on public.video_reactions to authenticated;
grant select on public.video_reaction_totals to anon,authenticated;
create policy video_reactions_select_own on public.video_reactions for select to authenticated using (user_id=(select auth.uid()));
create policy video_reactions_insert_own on public.video_reactions for insert to authenticated with check (user_id=(select auth.uid()));
create policy video_reactions_delete_own on public.video_reactions for delete to authenticated using (user_id=(select auth.uid()));
create policy video_reaction_totals_read on public.video_reaction_totals for select to anon,authenticated using (exists(select 1 from public.videos v where v.id=video_id));
create function private.sync_video_reaction_totals() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    insert into public.video_reaction_totals(video_id,reaction,total) values(new.video_id,new.reaction,1)
    on conflict(video_id,reaction) do update set total=public.video_reaction_totals.total+1;
    return new;
  end if;
  update public.video_reaction_totals set total=total-1 where video_id=old.video_id and reaction=old.reaction and total>0;
  return old;
end $$;
revoke all on function private.sync_video_reaction_totals() from public,anon,authenticated;
create trigger video_reactions_sync_totals after insert or delete on public.video_reactions for each row execute function private.sync_video_reaction_totals();
