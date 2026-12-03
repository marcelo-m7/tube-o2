import type { WatchEntry } from '@/features/videos/watchHistory';
import type { Playlist, PlaylistVideo } from '@/entities/playlist/playlist.types';
import { isTvFilmCollection, matchesTvFilm, tvFilmKind } from '@/entities/playlist/tvTube';

export type FilmKind = ReturnType<typeof tvFilmKind>;
export type FilmCollection = Pick<Playlist, 'id' | 'name' | 'description' | 'metadata' | 'is_public' | 'is_ordered' | 'course_code' | 'unit_code'> & Partial<Pick<Playlist, 'tags'>>;
export type FilmEntry = { collection: FilmCollection; video: NonNullable<PlaylistVideo['video']> };
export const filmKinds: FilmKind[] = ['features','shorts','documentaries','otherFilms'];
export const filmShelfLimit = 16;

export const filmThemes = ['comedy','drama','brazilian','independent','animation','horror','documentary','romance'] as const;
export type FilmTheme = typeof filmThemes[number];
const aliases: Record<FilmTheme, readonly string[]> = {
  comedy:['comedia','comedy','humor'],
  drama:['drama','drame'],
  brazilian:['cinema brasileiro','cine brasileno','brazilian cinema','cinema bresilien','filmes brasileiros'],
  independent:['cinema independente','cine independiente','independent cinema','cinema independant','filmes independentes'],
  animation:['animacao','animation','animacion'],
  horror:['terror','horror','horreur'],
  documentary:['documentario','documentarios','documentary','documental','documentaire'],
  romance:['romance','romantic','romantico'],
};
function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function filmEvidence(collection: FilmCollection, youtubeId: string) {
  const sources = asRecord(asRecord(collection.metadata).source_evidence_by_video);
  return Object.prototype.hasOwnProperty.call(sources, youtubeId) ? asRecord(sources[youtubeId]) : {};
}

function explicitFilmKind(evidence: Record<string, unknown>): FilmKind | undefined {
  switch (evidence.film_kind) {
    case 'feature': return 'features';
    case 'short': return 'shorts';
    case 'documentary': return 'documentaries';
    // Explicit alternative formats must not inherit a short or feature collection's classification.
    case 'medium':
    case 'pilot':
    case 'animation_test':
    case 'stage_fiction': return 'otherFilms';
    default: return undefined;
  }
}

function evidenceSearchText(evidence: Record<string, unknown>) {
  const director = typeof evidence.director === 'string' ? evidence.director.trim() : '';
  const year = evidence.production_year;
  return [director, typeof year === 'number' && Number.isInteger(year) && year >= 1888 && year <= 2100 ? String(year) : ''].filter(Boolean).join(' ');
}

const normalizeTag=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export function readFilmTheme(value:string|null|undefined): FilmTheme|undefined {
  return filmThemes.find(theme=>theme===value);
}
export function matchesFilmTheme(collection:FilmCollection,theme?:FilmTheme) {
  if (!theme) return true;
  if (theme==='documentary' && tvFilmKind(collection)==='documentaries') return true;
  return (collection.tags ?? []).some(tag=>aliases[theme].includes(normalizeTag(tag)));
}

/** Counts unique playable references, not verified playback or individual genre metadata. */
export function availableFilmThemes(collections:readonly FilmCollection[],rows:readonly Pick<PlaylistVideo,'playlist_id'|'video'>[]) {
  return filmThemes.map(theme=>({theme,count:groupFilmEntries(collections,rows,'',theme).count})).filter(item=>item.count>0);
}

/** Keep editorial collection order and one link per title/source, including search aliases. */
export function groupFilmEntries(collections: readonly FilmCollection[], rows: readonly Pick<PlaylistVideo, 'playlist_id' | 'video'>[], search = '', theme?: FilmTheme) {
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
    for (const video of videosByCollection.get(collection.id) ?? []) {
      const evidence = filmEvidence(collection, video.youtube_id);
      const explicitKind = explicitFilmKind(evidence);
      const kind = explicitKind ?? tvFilmKind(collection);
      // An individually classified work takes precedence over a mixed collection's documentary tag.
      const matchesTheme = theme === 'documentary' && explicitKind
        ? explicitKind === 'documentaries'
        : matchesFilmTheme(collection, theme);
      if (!matchesTheme) continue;
      if (!matchesTvFilm(search, video.title, collection.name + ' ' + evidenceSearchText(evidence))) continue;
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
