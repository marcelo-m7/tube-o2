import { supabase } from '@/shared/api/supabase/supabaseClient';
import { reactionCounts, reactionTypes, buildReactionHighlights, type ReactionType, type ReactionPeriod } from './reaction.types';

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

/** Fetch positive public totals, then resolve video metadata in a single bounded batch. */
export async function listReactionHighlights(reaction: ReactionType, period: ReactionPeriod = 'all', signal?: AbortSignal) {
  let ranking = period === 'week'
    ? supabase.from('v_video_reaction_weekly').select('video_id,total').eq('reaction', reaction).gt('total', 0).order('total', {ascending: false}).order('video_id').limit(24)
    : supabase.from('video_reaction_totals').select('video_id,total').eq('reaction', reaction).gt('total', 0).order('total', {ascending: false}).order('video_id').limit(24);
  if (signal) ranking = ranking.abortSignal(signal);
  const {data: rows,error} = await ranking;
  if (error) throw error;
  const validRows = (rows ?? []).filter((row): row is {video_id: string;total: number} => !!row.video_id && typeof row.total === 'number');
  if (!validRows.length) return [];
  let videos = supabase.from('videos').select('id,slug,title,youtube_id,channel_name,thumbnail_url')
    .in('id', validRows.map(row => row.video_id));
  if (signal) videos = videos.abortSignal(signal);
  const result = await videos;
  if (result.error) throw result.error;
  return buildReactionHighlights(validRows, result.data ?? [], 6);
}

/** Weekly views are a privacy-thresholded, refreshed aggregate, never raw viewer events. */
export async function listWeeklyViewHighlights(signal?: AbortSignal) {
  let ranking = supabase.from('video_weekly_view_highlights')
    .select('video_id,total').gte('total', 3).order('total', {ascending:false}).order('video_id').limit(12);
  if (signal) ranking = ranking.abortSignal(signal);
  const {data: rows,error} = await ranking;
  if (error) throw error;
  if (!rows?.length) return [];
  let videos = supabase.from('videos').select('id,slug,title,youtube_id,channel_name,thumbnail_url')
    .in('id', rows.map(row=>row.video_id));
  if (signal) videos = videos.abortSignal(signal);
  const result = await videos;
  if (result.error) throw result.error;
  return buildReactionHighlights(rows,result.data ?? [],6);
}
