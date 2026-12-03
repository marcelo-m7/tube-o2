import type { Playlist } from './playlist.types';

const genericTags = new Set(['brasil', 'brazil', 'cultura pop', 'humor', 'comédia', 'comedia', 'televisão', 'entretenimento', 'nostalgia', 'cultura', 'diatv', 'arquivo']);
const ignoredTags = new Set(['monynha', 'curadoria', 'youtube', 'und', 'fun', 'tv-tube']);
const normalizedTags = (tags: readonly string[] = []) => new Set(tags.map(tag => tag.trim().toLowerCase()).filter(tag => tag && !ignoredTags.has(tag)));

export function isPublicCollection(playlist: Playlist) {
  return playlist.is_public && !playlist.is_ordered && !playlist.course_code && !playlist.unit_code;
}

function editorialLinks(source: Playlist): Set<string> {
  const metadata = source.metadata;
  if (!metadata || Array.isArray(metadata) || typeof metadata !== 'object') return new Set();
  const values = [metadata.related_collection_slug, ...(Array.isArray(metadata.related_collection_slugs) ? metadata.related_collection_slugs : [])];
  return new Set(values.filter((value): value is string => typeof value === 'string' && value.trim().length > 0));
}

/** Explicit editorial links precede shared themes; never recommend private or curricular content. */
export function rankRelatedCollections(source: Playlist, candidates: Playlist[], limit = 4): Playlist[] {
  if (!isPublicCollection(source) || limit <= 0) return [];
  const sourceTags = normalizedTags(source.tags ?? []);
  const linkedSlugs = editorialLinks(source);
  const unique = new Map(candidates.filter(p => p.id !== source.id && isPublicCollection(p) && (p.video_count ?? 0) > 0).map(p => [p.id, p]));
  return [...unique.values()].map(playlist => {
    const shared = [...normalizedTags(playlist.tags ?? [])].filter(tag => sourceTags.has(tag));
    const specific = shared.filter(tag => !genericTags.has(tag)).length;
    return { playlist, linked: linkedSlugs.has(playlist.slug), score: specific * 4 + Math.min(shared.length - specific, 4) * 0.25 };
  }).filter(item => item.linked || item.score > 0).sort((a,b) => Number(b.linked) - Number(a.linked) || b.score - a.score || a.playlist.id.localeCompare(b.playlist.id)).slice(0, limit).map(item => item.playlist);
}
