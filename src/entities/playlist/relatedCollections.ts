import type { Playlist } from './playlist.types';

const genericTags = new Set(['brasil', 'brazil', 'cultura pop', 'humor', 'comédia', 'comedia', 'televisão', 'entretenimento', 'nostalgia', 'cultura']);
const ignoredTags = new Set(['monynha', 'curadoria', 'youtube', 'und', 'fun']);
const normalizedTags = (tags: readonly string[] = []) => new Set(tags.map(tag => tag.trim().toLowerCase()).filter(tag => tag && !ignoredTags.has(tag)));

export function isPublicCollection(playlist: Playlist) {
  return playlist.is_public && !playlist.is_ordered && !playlist.course_code && !playlist.unit_code;
}

/** Rank public cultural collections by shared editorial themes, never private or curricular content. */
export function rankRelatedCollections(source: Playlist, candidates: Playlist[], limit = 4): Playlist[] {
  if (!isPublicCollection(source) || limit <= 0) return [];
  const sourceTags = normalizedTags(source.tags ?? []);
  const unique = new Map(candidates.filter(p => p.id !== source.id && isPublicCollection(p) && (p.video_count ?? 0) > 0).map(p => [p.id, p]));
  return [...unique.values()].map(playlist => {
    const shared = [...normalizedTags(playlist.tags ?? [])].filter(tag => sourceTags.has(tag));
    const specific = shared.filter(tag => !genericTags.has(tag)).length;
    return { playlist, score: specific * 4 + Math.min(shared.length - specific, 4) * 0.25 };
  }).filter(item => item.score > 0).sort((a,b) => b.score - a.score || a.playlist.id.localeCompare(b.playlist.id)).slice(0, limit).map(item => item.playlist);
}
