import type { WatchEntry } from '@/features/videos/watchHistory';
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

/** Join only the current public film catalog with valid local playback history. */
export function resumableFilms(groups: ReadonlyMap<FilmKind, FilmEntry[]>, history: readonly WatchEntry[]) {
  const available = new Map(filmKinds.flatMap(kind => groups.get(kind) ?? []).map(entry => [entry.video.id, entry]));
  const seen = new Set<string>();
  return [...history].sort((a,b)=>b.updatedAt-a.updatedAt).flatMap(saved=>{
    const entry = available.get(saved.id);
    if (!entry || seen.has(saved.id) || !entry.video.youtube_id || entry.video.youtube_id !== saved.youtubeId ||
      !Number.isSafeInteger(saved.position) || saved.position < 10 || saved.position > 9999999 ||
      !Number.isFinite(saved.duration) || saved.position >= saved.duration ||
      (entry.video.duration_seconds != null && entry.video.duration_seconds > 0 && saved.position >= entry.video.duration_seconds)) return [];
    seen.add(saved.id);
    return [{...entry, position:saved.position, duration:saved.duration}];
  }).slice(0,6);
}
