import type { VideoWithCategory } from './video.types';

const nonEditorialTags = new Set(['monynha', 'fun', 'curadoria', 'youtube', 'und']);
const broadTags = new Set(['brasil', 'brazil', 'cultura pop', 'humor', 'comédia', 'comedia', 'televisão', 'entretenimento', 'nostalgia', 'reality', 'cultura', 'cinema', 'música', 'music']);
const tagKey = (tag: string) => tag.trim().toLowerCase();

export function normalizeRelatedTags(tags: readonly string[] = []): string[] {
  return [...new Set(tags.map((tag) => tag.trim()).filter((tag) => tag && !nonEditorialTags.has(tagKey(tag))))].sort();
}

/** Use specific topics to avoid broad tags flooding the bounded candidate pool. */
export function relatedSearchTags(tags: readonly string[] = []): string[] {
  const normalized = normalizeRelatedTags(tags);
  const specific = normalized.filter((tag) => !broadTags.has(tagKey(tag)));
  return specific.length ? specific : normalized;
}

/** Prefer specific shared topics, then broad affinity/category, with stable tie breaks. */
export function rankRelatedVideos(
  candidates: VideoWithCategory[],
  currentVideoId: string,
  categoryId: string | null,
  tags: readonly string[],
  limit: number,
): VideoWithCategory[] {
  const normalizedTags = new Set(normalizeRelatedTags(tags).map(tagKey));
  const unique = new Map(candidates.filter((video) => video.id !== currentVideoId).map((video) => [video.id, video]));
  const score = (video: VideoWithCategory) => {
    const overlap = new Set(normalizeRelatedTags(video.enrichment?.semantic_tags ?? []).map(tagKey));
    const shared = [...overlap].filter((tag) => normalizedTags.has(tag));
    const specific = shared.filter((tag) => !broadTags.has(tag)).length;
    const broad = shared.length - specific;
    return specific * 4 + Math.min(broad, 4) * 0.25 + (categoryId && video.category_id === categoryId ? 1 : 0);
  };
  return [...unique.values()].filter((video) => score(video) > 0).sort((a, b) =>
    score(b) - score(a) || (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) || a.id.localeCompare(b.id),
  ).slice(0, Math.max(0, limit));
}
