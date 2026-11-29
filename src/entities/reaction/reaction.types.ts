export const reactionTypes = ['funny', 'iconic', 'surprising'] as const;
export type ReactionType = typeof reactionTypes[number];
export const reactionKeys = {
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
