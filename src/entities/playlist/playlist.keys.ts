export interface PlaylistListParams {
  authorId?: string;
  isPublic?: boolean;
  searchQuery?: string;
  filter?: 'all' | 'my' | 'collaborating' | 'editable' | 'following';
  userId?: string;
  onlyWithVideos?: boolean;
  onlyCollections?: boolean;
  tvTube?: boolean;
  limit?: number;
}

const normalizePlaylistListParams = (params: PlaylistListParams = {}) => ({
  authorId: params.authorId ?? '',
  isPublic: params.isPublic ?? null,
  searchQuery: params.searchQuery ?? '',
  filter: params.filter ?? 'all',
  userId: params.userId ?? '',
  onlyWithVideos: params.onlyWithVideos ?? null,
  onlyCollections: params.onlyCollections ?? false,
  tvTube: params.tvTube ?? false,
  limit: params.limit ?? null,
});

export const playlistKeys = {
  all: ['playlists'] as const,
  lists: () => [...playlistKeys.all, 'list'] as const,
  list: (params?: PlaylistListParams) => [...playlistKeys.lists(), normalizePlaylistListParams(params)] as const,
  details: () => [...playlistKeys.all, 'detail'] as const,
  detail: (id: string) => [...playlistKeys.details(), id] as const,
  videos: (playlistId: string) => [...playlistKeys.all, 'videos', playlistId] as const,
  tvFilmVideos: (playlistIds: string[]) => [...playlistKeys.all, 'tv-film-videos', [...playlistIds].sort()] as const,
  collaborators: (playlistId: string) => [...playlistKeys.all, 'collaborators', playlistId] as const,
  social: (playlistId: string, userId: string) => [...playlistKeys.all, 'social', playlistId, userId] as const,
  recentTv: (userId?: string) => [...playlistKeys.all, 'recent-tv', userId ?? ''] as const,
  recentLearning: (userId?: string) => [...playlistKeys.all, 'recent-learning', userId ?? ''] as const,
  progress: (playlistId: string, userId?: string) => [...playlistKeys.all, 'progress', playlistId, userId ?? ''] as const,
};
