export const reactionTypes = ['funny', 'iconic', 'surprising'] as const;
export type ReactionType = typeof reactionTypes[number];
export type ReactionPeriod = 'week' | 'all';
export const reactionKeys = {
  highlights: () => ['video-reactions', 'highlights'] as const,
  highlight: (reaction: ReactionType, period?: ReactionPeriod) => period ? [...reactionKeys.highlights(), reaction, period] as const : [...reactionKeys.highlights(), reaction] as const,
  totals: (videoId: string) => ['video-reactions', 'totals', videoId] as const,
  own: (videoId: string, userId?: string) => ['video-reactions', 'own', videoId, userId ?? null] as const,
};

export function reactionCounts(rows: {reaction: string; total: number}[]): Record<ReactionType, number> {
  const counts = { funny: 0, iconic: 0, surprising: 0 };
  for (const row of rows) {
    if (reactionTypes.includes(row.reaction as ReactionType)) {
      counts[row.reaction as ReactionType] = Math.max(0, Number(row.total) || 0);
    }
  }
  return counts;
}

export function buildReactionHighlights<T extends {id: string; title: string; youtube_id: string}>(rows: {video_id: string; total: number}[], videos: T[], limit = 6) {
  const byId = new Map(videos.map(video => [video.id, video]));
  const seen = new Set<string>();
  return [...rows].sort((a,b) => b.total-a.total || a.video_id.localeCompare(b.video_id)).flatMap(row => {
    const video = byId.get(row.video_id);
    if (!video || seen.has(row.video_id) || row.total <= 0 || !video.title.trim() || video.title.trim() === video.youtube_id) return [];
    seen.add(row.video_id);
    return [{video,total:row.total}];
  }).slice(0,limit);
}
