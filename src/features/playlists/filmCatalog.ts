import type { Playlist, PlaylistVideo } from '@/entities/playlist/playlist.types';
import { isTvFilmCollection, matchesTvFilm, tvFilmKind } from '@/entities/playlist/tvTube';

export type FilmKind = ReturnType<typeof tvFilmKind>;
export type FilmCollection = Pick<Playlist, 'id' | 'name' | 'description' | 'metadata' | 'is_public' | 'is_ordered' | 'course_code' | 'unit_code'>;
export type FilmEntry = { collection: FilmCollection; video: NonNullable<PlaylistVideo['video']> };
export const filmKinds: FilmKind[] = ['features','shorts','documentaries','otherFilms'];
export const filmShelfLimit = 16;

/** Keep editorial collection order and one link per title/source, including search aliases. */
export function groupFilmEntries(collections: readonly FilmCollection[], rows: readonly Pick<PlaylistVideo, 'playlist_id' | 'video'>[], search = '') {
  const videosByCollection = new Map<string, NonNullable<PlaylistVideo['video']>[]>();
  for (const {playlist_id,video} of rows) {
    if (!video || !video.id || !video.title?.trim()) continue;
    const videos = videosByCollection.get(playlist_id) ?? [];
    videos.push(video);
    videosByCollection.set(playlist_id,videos);
  }
  const groups = new Map<FilmKind, FilmEntry[]>();
  const seen = new Set<string>();
  const sources = new Set<string>();
  for (const collection of collections) {
    if (!isTvFilmCollection(collection)) continue;
    const kind = tvFilmKind(collection);
    for (const video of videosByCollection.get(collection.id) ?? []) {
      if (!matchesTvFilm(search,video.title,collection.name)) continue;
      if (seen.has(video.id) || (video.youtube_id && sources.has(video.youtube_id))) continue;
      seen.add(video.id);
      if (video.youtube_id) sources.add(video.youtube_id);
      const group = groups.get(kind) ?? [];
      group.push({collection,video});
      groups.set(kind,group);
    }
  }
  return {groups,count:seen.size};
}

/** Deterministic editorial highlight: prefer an actual feature film with artwork. */
export function selectFeaturedFilm(groups: ReadonlyMap<FilmKind, FilmEntry[]>) {
  const ordered = filmKinds.flatMap(kind => groups.get(kind) ?? []);
  if (ordered.length < 3) return undefined;
  return ordered.find(entry => Boolean(entry.video.thumbnail_url?.trim())) ?? ordered[0];
}
