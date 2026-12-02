import { normalizeRelatedTags } from './relatedVideos';
import { readVideoDuration, type VideoDuration } from './videoDuration';

export interface VideoListParams {
  featured?: boolean;
  limit?: number;
  offset?: number;
  searchQuery?: string;
  channelName?: string;
  duration?: VideoDuration;
  filterMode?: 'all' | 'any';
  categoryIds?: string[];
  categoryId?: string;
  languages?: string[];
  language?: string;
  sortBy?: 'recent' | 'mostViewed' | 'mostFavorited';
  semanticTags?: string[];
  semanticTag?: string;
  submittedBy?: string;
  includeEnrichment?: boolean;
  projection?: 'full' | 'card';
}

const normalizeStringArray = (value?: string[] | null) =>
  [...new Set((value ?? []).map((item) => item.trim()).filter(Boolean))].sort();

const normalizeVideoListParams = (params: VideoListParams = {}) => ({
  featured: params.featured ?? false,
  limit: params.limit ?? null,
  offset: params.offset ?? 0,
  searchQuery: params.searchQuery?.trim() ?? '',
  channelName: params.channelName?.trim() ?? '',
  duration: readVideoDuration(params.duration) ?? null;
  filterMode: params.filterMode ?? 'all',
  categoryIds: normalizeStringArray(params.categoryIds),
  categoryId: params.categoryId ?? '',
  languages: normalizeStringArray(params.languages),
  language: params.language ?? '',
  sortBy: params.sortBy ?? 'recent',
  semanticTags: normalizeStringArray(params.semanticTags),
  semanticTag: params.semanticTag ?? '',
  submittedBy: params.submittedBy ?? '',
  includeEnrichment: params.includeEnrichment !== false,
  projection: params.includeEnrichment === false ? 'card' : params.projection ?? 'full',
});

export const videoKeys = {
  all: ['videos'] as const,
  favoriteTopicTags: (ids: string[]) => [...videoKeys.all, 'favorite-topic-tags', [...new Set(ids)].sort()] as const,
  semanticTags: (limit = 200) => [...videoKeys.all, 'semantic-tags', limit] as const,
  lists: () => [...videoKeys.all, 'list'] as const,
  list: (params?: VideoListParams) => [...videoKeys.lists(), normalizeVideoListParams(params)] as const,
  infiniteList: (params?: VideoListParams) => [
    ...videoKeys.lists(),
    'infinite',
    normalizeVideoListParams({ ...params, offset: 0 }),
  ] as const,
  editable: (submittedBy: string) => [...videoKeys.all, 'editable', submittedBy] as const,
  details: () => [...videoKeys.all, 'detail'] as const,
  detail: (id: string) => [...videoKeys.details(), id] as const,
  featured: (limit: number, offset = 0) => [...videoKeys.all, 'featured', limit, offset] as const,
  recent: (limit: number) => [...videoKeys.all, 'recent', limit] as const,
  related: (currentVideoId: string, categoryId: string | null, limit: number, semanticTags: readonly string[] = []) =>
    [...videoKeys.all, 'related', currentVideoId, categoryId ?? 'none', limit, normalizeRelatedTags(semanticTags)] as const,
  count: () => [...videoKeys.all, 'count'] as const,
};
