import { getVideoRoute } from '@/entities/video/video.routes';
import type { Video } from '@/entities/video/video.types';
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

/** Only accept actual playlist UUIDs from untrusted query parameters. */
export function readPlaylistContext(search: string): string | undefined {
  const id = new URLSearchParams(search).get('playlist');
  return id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : undefined;
}

export function playlistVideoRoute(video: Pick<Video, 'id'> & Partial<Pick<Video, 'slug'>>, playlistId: string, startAt?: number): string {
  const params = new URLSearchParams({ playlist: playlistId });
  if (typeof startAt === 'number' && Number.isSafeInteger(startAt) && startAt > 0 && startAt <= 9999999) params.set('t', String(startAt));
  return getVideoRoute(video) + '?' + params.toString();
}

export function getPlaylistSequence(videos: PlaylistVideo[], currentId: string) {
  const available = [...new Map(videos.filter((item) => !!item.video).map((item) => [item.video_id, item])).values()];
  const index = available.findIndex((item) => item.video_id === currentId);
  if (index < 0) return undefined;
  return { position: index + 1, total: available.length, previous: available[index - 1], next: available[index + 1] };
}
