-- Community collections: least-privilege access and coalesced inbox events.
alter table public.playlist_follows enable row level security;
alter table public.playlist_editor_requests enable row level security;
revoke all on public.playlist_follows, public.playlist_editor_requests from anon, authenticated;
grant select, delete on public.playlist_follows to authenticated;
grant insert (playlist_id,user_id,notifications_enabled) on public.playlist_follows to authenticated;
grant update (notifications_enabled) on public.playlist_follows to authenticated;
grant select on public.playlist_editor_requests to authenticated;
grant insert (playlist_id,requester_id,message) on public.playlist_editor_requests to authenticated;
grant update (status,reviewed_by,reviewed_at,review_note) on public.playlist_editor_requests to authenticated;
drop policy if exists playlist_follows_select_own_or_public_playlist on public.playlist_follows;
create policy playlist_follows_select_own on public.playlist_follows for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists playlist_editor_requests_review_by_owner_or_collaborator on public.playlist_editor_requests;
create policy playlist_editor_requests_review_by_owner on public.playlist_editor_requests for update to authenticated
using (status='pending' and requester_id<>(select auth.uid()) and exists (select 1 from public.playlists p where p.id=playlist_id and p.author_id=(select auth.uid())))
with check (status in ('approved','rejected') and requester_id<>(select auth.uid()) and reviewed_by=(select auth.uid()) and reviewed_at is not null and exists (select 1 from public.playlists p where p.id=playlist_id and p.author_id=(select auth.uid())));
drop policy if exists playlist_editor_requests_select_relevant on public.playlist_editor_requests;
create policy playlist_editor_requests_select_relevant on public.playlist_editor_requests for select to authenticated using (requester_id=(select auth.uid()) or exists(select 1 from public.playlists p where p.id=playlist_id and p.author_id=(select auth.uid())));
drop policy if exists playlist_editor_requests_insert_own on public.playlist_editor_requests;
create policy playlist_editor_requests_insert_own on public.playlist_editor_requests for insert to authenticated with check (
requester_id=(select auth.uid()) and status='pending' and reviewed_by is null and reviewed_at is null
and exists(select 1 from public.playlists p where p.id=playlist_id and p.is_public and p.author_id<>(select auth.uid()))
and not exists(select 1 from public.playlist_collaborators c where c.playlist_id=playlist_editor_requests.playlist_id and c.user_id=(select auth.uid()) and c.role='editor'));
-- Prevent cancellation from being used to forge review metadata.
drop policy if exists playlist_editor_requests_cancel_own_pending on public.playlist_editor_requests;
create policy playlist_editor_requests_cancel_own_pending on public.playlist_editor_requests for update to authenticated using (requester_id=(select auth.uid()) and status='pending') with check(requester_id=(select auth.uid()) and status='cancelled' and reviewed_by is null and reviewed_at is null and review_note is null);
create or replace function private.approve_collection_collaborator() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='approved' and old.status='pending' then
   if auth.uid() is null or new.requester_id=auth.uid() or not exists(select 1 from public.playlists p where p.id=new.playlist_id and p.author_id=auth.uid()) then raise exception 'Only the owner can approve collaboration' using errcode='42501'; end if;
   insert into public.playlist_collaborators(playlist_id,user_id,role) values(new.playlist_id,new.requester_id,'editor') on conflict(playlist_id,user_id) do update set role='editor';
 end if;
 return new;
end $$;
revoke all on function private.approve_collection_collaborator() from public,anon,authenticated;
drop trigger if exists playlist_editor_requests_add_collaborator on public.playlist_editor_requests;
create trigger playlist_editor_requests_add_collaborator after update on public.playlist_editor_requests for each row execute function private.approve_collection_collaborator();
create unique index if not exists notifications_unread_collection_unique on public.notifications(user_id,entity_id) where type='playlist_new_video' and entity_type='playlist' and is_read=false;
create or replace function private.notify_collection_followers() returns trigger language plpgsql security definer set search_path='' as $$
begin
 -- One unread event per collection and follower, including bulk imports. Do not expose private collections.
 insert into public.notifications(user_id,actor_id,type,title,message,entity_type,entity_id)
 select f.user_id,null,'playlist_new_video','New videos in a collection','A collection you follow has new videos.','playlist',new.playlist_id
 from public.playlist_follows f join public.playlists p on p.id=f.playlist_id join public.profiles pr on pr.id=f.user_id
 where f.playlist_id=new.playlist_id and f.notifications_enabled and p.is_public
 and f.user_id is distinct from new.added_by and f.user_id is distinct from p.author_id and f.user_id is distinct from auth.uid()
 on conflict do nothing;
 return new;
end $$;
revoke all on function private.notify_collection_followers() from public,anon,authenticated;
drop trigger if exists playlist_videos_notify_followers on public.playlist_videos;
create trigger playlist_videos_notify_followers after insert on public.playlist_videos for each row execute function private.notify_collection_followers();
