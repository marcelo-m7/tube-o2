import type { VideoListParams } from '@/entities/video/video.keys';
import { readVideoDuration } from '@/entities/video/videoDuration';

type Sort = NonNullable<VideoListParams['sortBy']>;
type Match = NonNullable<VideoListParams['filterMode']>;
const unique = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))];

export function readCatalogFilters(params: URLSearchParams) {
  const sort = params.get('sort');
  const duration = readVideoDuration(params.get('duration'));
  return {
    searchQuery: params.get('query') ?? '',
    channelName: params.get('channel')?.trim() ?? '',
    categoryIds: unique((params.get('category') ?? '').split(',')),
    languages: unique((params.get('language') ?? '').split(',').map((v) => v.trim() === 'und' ? 'other' : v)),
    semanticTags: unique(params.has('topic') ? params.getAll('topic') : (params.get('tag') ?? '').split(',')),
    sortBy: (sort === 'mostViewed' || sort === 'mostFavorited' ? sort : 'recent') as Sort,
    filterMode: (params.get('match') === 'any' ? 'any' : 'all') as Match,
    duration,
    featured: !duration && params.get('featured') === 'true',
  };
}

export function writeCatalogFilter(params: URLSearchParams, key: string, value: string | string[]) {
  const next = new URLSearchParams(params);
  next.delete(key);
  if (key === 'duration') {
    const duration = readVideoDuration(value);
    if (duration) {
      next.set('duration', duration);
      next.delete('featured');
    }
    return next;
  }
  if (key === 'topic') next.delete('tag');
  if (Array.isArray(value)) {
    const values = unique(value);
    if (key === 'topic') values.forEach((item) => next.append(key, item));
    else if (values.length) next.set(key, values.join(','));
  } else if (value && !(key === 'sort' && value === 'recent') && !(key === 'match' && value === 'all')) {
    next.set(key, value);
  }
  return next;
}

export function clearCatalogFilters(params: URLSearchParams) {
  const next = new URLSearchParams(params);
  ['query', 'channel', 'category', 'language', 'tag', 'topic', 'sort', 'match', 'duration'].forEach((key) => next.delete(key));
  return next;
}

export function uniqueCatalogItems<T extends { id: string }>(pages: T[][]): T[] {
  const seen = new Set<string>();
  return pages.flat().filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

/** A shareable topic link, including tags with commas or reserved URL characters. */
export function catalogTopicRoute(tag: string): string {
  return '/videos?' + writeCatalogFilter(new URLSearchParams(), 'topic', [tag]).toString();
}

export function catalogChannelRoute(channel: string): string {
  const name = channel.trim();
  return name ? '/videos?' + new URLSearchParams({ channel: name }).toString() : '/videos';
}
