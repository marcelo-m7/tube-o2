import type { Playlist } from './playlist.types';

export type LearningMembership = { playlist_id: string; video_id: string; video: { id: string } | null };
export type LearningWatch = { playlist_id: string; video_id: string };
export type RecentLearningPath = { playlist: Playlist; watched: number; total: number };

export function buildRecentLearningPaths(orderedIds: string[], playlists: Playlist[], members: LearningMembership[], watches: LearningWatch[]): RecentLearningPath[] {
  const byPlaylist = new Map<string, Set<string>>();
  const watchedByPlaylist = new Map<string, Set<string>>();
  for (const member of members) {
    if (!member.video) continue;
    if (!byPlaylist.has(member.playlist_id)) byPlaylist.set(member.playlist_id, new Set());
    byPlaylist.get(member.playlist_id)!.add(member.video_id);
  }
  for (const watch of watches) {
    if (!watchedByPlaylist.has(watch.playlist_id)) watchedByPlaylist.set(watch.playlist_id, new Set());
    watchedByPlaylist.get(watch.playlist_id)!.add(watch.video_id);
  }
  const visible = new Map(playlists.map((playlist) => [playlist.id, playlist]));
  return [...new Set(orderedIds)].flatMap((id) => {
    const playlist = visible.get(id);
    const ids = byPlaylist.get(id);
    if (!playlist || !ids?.size) return [];
    const watched = [...ids].filter((videoId) => watchedByPlaylist.get(id)?.has(videoId)).length;
    return watched > 0 ? [{ playlist, watched, total: ids.size }] : [];
  });
}
