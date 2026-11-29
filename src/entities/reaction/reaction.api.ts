import { supabase } from '@/shared/api/supabase/supabaseClient';
import { reactionCounts, reactionTypes, type ReactionType } from './reaction.types';

export async function listReactionTotals(videoId: string, signal?: AbortSignal) {
  let query = supabase.from('video_reaction_totals').select('reaction,total').eq('video_id', videoId);
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  return reactionCounts(data ?? []);
}

export async function listOwnReactions(videoId: string, userId: string, signal?: AbortSignal) {
  let query = supabase.from('video_reactions').select('reaction').eq('video_id',videoId).eq('user_id',userId);
  if (signal) query = query.abortSignal(signal);
  const {data,error} = await query;
  if (error) throw error;
  return (data ?? []).map(row => row.reaction).filter((value): value is ReactionType => reactionTypes.includes(value as ReactionType));
}

export async function setReaction(input: {videoId: string; userId: string; reaction: ReactionType; active: boolean}) {
  const {videoId,userId,reaction,active} = input;
  if (active) {
    const {error} = await supabase.from('video_reactions').insert({video_id:videoId,user_id:userId,reaction});
    if (error && error.code !== '23505') throw error;
  } else {
    const {error} = await supabase.from('video_reactions').delete().eq('video_id',videoId).eq('user_id',userId).eq('reaction',reaction);
    if (error) throw error;
  }
}
