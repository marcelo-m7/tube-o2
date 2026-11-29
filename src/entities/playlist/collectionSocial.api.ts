import { supabase } from '@/shared/api/supabase/supabaseClient';
import type { Database } from '@/integrations/supabase/types';

export type EditorRequest = Database['public']['Tables']['playlist_editor_requests']['Row'];
export async function loadCollectionSocial(playlistId: string, userId: string) {
  const [follow, requests] = await Promise.all([
    supabase.from('playlist_follows').select('id').eq('playlist_id', playlistId).eq('user_id', userId).maybeSingle(),
    supabase.from('playlist_editor_requests').select('*').eq('playlist_id', playlistId).order('created_at', {ascending: false}),
  ]);
  if (follow.error) throw follow.error;
  if (requests.error) throw requests.error;
  const rows = requests.data ?? [];
  const pendingIds = rows.filter(r => r.status === 'pending').map(r => r.requester_id);
  let names: Record<string,string> = {};
  if (pendingIds.length) {
    const profiles = await supabase.from('profiles').select('id,username,display_name').in('id', pendingIds);
    if (profiles.error) throw profiles.error;
    names = Object.fromEntries((profiles.data ?? []).map(p => [p.id, p.display_name || p.username || p.id]));
  }
  return { following: !!follow.data, requests: rows, names };
}

export async function setCollectionFollow(playlistId: string, userId: string, following: boolean) {
  const result = following
    ? await supabase.from('playlist_follows').upsert({playlist_id: playlistId,user_id: userId},{onConflict:'playlist_id,user_id',ignoreDuplicates:true})
    : await supabase.from('playlist_follows').delete().eq('playlist_id',playlistId).eq('user_id',userId);
  if (result.error) throw result.error;
}
export async function requestCollectionEdit(playlistId: string, userId: string) {
  const {error} = await supabase.from('playlist_editor_requests').insert({playlist_id:playlistId,requester_id:userId});
  if (error && error.code !== '23505') throw error;
}
export async function decideCollectionRequest(requestId: string, userId: string, status: 'approved'|'rejected'|'cancelled') {
  const patch = status === 'cancelled' ? {status} : {status,reviewed_by:userId,reviewed_at:new Date().toISOString()};
  const {error} = await supabase.from('playlist_editor_requests').update(patch).eq('id',requestId).eq('status','pending').select('id').single();
  if (error) throw error;
}
/** Insert only; existing associations and third-party choices are preserved. */
export async function saveVideoToCollection(playlistId: string, videoId: string, userId: string) {
  const {error} = await supabase.from('playlist_videos').upsert({playlist_id:playlistId,video_id:videoId,added_by:userId},{onConflict:'playlist_id,video_id',ignoreDuplicates:true});
  if (error) throw error;
}

/** Only this submission's marked automatic row, and only under current playlist RLS. */
export async function getOwnAutomaticAssignment(assignment: {id:string;playlistId:string}, videoId:string, userId:string) {
  const {data,error}=await supabase.from('playlist_videos').select('id').eq('id',assignment.id)
    .eq('playlist_id',assignment.playlistId).eq('video_id',videoId).eq('added_by',userId)
    .ilike('notes','Assigned by playlist-assignment-v%').maybeSingle();
  if(error) throw error;
  return data;
}
export async function removeOwnAutomaticAssignment(assignment: {id:string;playlistId:string}, videoId:string, userId:string) {
  const {error}=await supabase.from('playlist_videos').delete().eq('id',assignment.id)
    .eq('playlist_id',assignment.playlistId).eq('video_id',videoId).eq('added_by',userId)
    .ilike('notes','Assigned by playlist-assignment-v%').select('id').single();
  if(error) throw error;
}
