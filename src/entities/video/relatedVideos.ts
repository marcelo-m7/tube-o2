import type { VideoWithCategory } from './video.types';

export function normalizeRelatedTags(tags: readonly string[] = []): string[] {
  return [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))].sort();
}

/** Prefer shared topics, then category, then recent publication, with stable tie breaks. */
export function rankRelatedVideos(
  candidates: VideoWithCategory[],
  currentVideoId: string,
  categoryId: string | null,
  tags: readonly string[],
  limit: number,
): VideoWithCategory[] {
  const normalizedTags = new Set(normalizeRelatedTags(tags).map((tag) => tag.toLowerCase()));
  const unique = new Map(candidates.filter((video) => video.id !== currentVideoId).map((video) => [video.id, video]));
  const score = (video: VideoWithCategory) => {
    const overlap = new Set(normalizeRelatedTags(video.enrichment?.semantic_tags ?? []).map((tag) => tag.toLowerCase()));
    const shared = [...overlap].filter((tag) => normalizedTags.has(tag)).length;
    return shared * 2 + (categoryId && video.category_id === categoryId ? 1 : 0);
  };
  return [...unique.values()].filter((video) => score(video) > 0).sort((a, b) =>
    score(b) - score(a) || (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) || a.id.localeCompare(b.id),
  ).slice(0, limit);
}
