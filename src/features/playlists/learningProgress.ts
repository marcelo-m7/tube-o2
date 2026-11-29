import type { Playlist, PlaylistCollaborator, PlaylistProgress, PlaylistVideo } from '@/entities/playlist/playlist.types';

export function summarizePlaylistProgress(videos: PlaylistVideo[], progress: PlaylistProgress[]) {
  const available = [...new Map(videos.filter((item) => !!item.video).map((item) => [item.video_id, item])).values()];
  const watched = new Set(progress.filter((item) => item.watched).map((item) => item.video_id));
  return { total: available.length, watched: available.filter((item) => watched.has(item.video_id)).length,
    next: available.find((item) => !watched.has(item.video_id)) };
}

/** Display permissions are independent of progress; backend RLS remains authoritative. */
export function canViewPlaylist(playlist: Pick<Playlist, 'is_public' | 'author_id'>, userId: string | undefined,
  collaborators: Pick<PlaylistCollaborator, 'user_id' | 'role'>[], canEdit: boolean) {
  return playlist.is_public || (!!userId && (playlist.author_id === userId || canEdit ||
    collaborators.some((item) => item.user_id === userId && (item.role === 'viewer' || item.role === 'editor'))));
}
