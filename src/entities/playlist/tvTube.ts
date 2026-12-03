import type { Json } from '@/integrations/supabase/types';
import type { Playlist } from './playlist.types';

export const tvFilmsRoute = '/tv-tube?view=films';
export const tvShowsDirectoryRoute = '/tv-tube?browse=all';
export const tvDiaTvRoute = '/tv-tube?universe=diatv';
export const TV_HOME_RAIL_LIMIT = 6;
export const TV_RAIL_PREVIEW_LIMIT = 8;
export const TV_GRID_PAGE_SIZE = 24;

type TvFields = Pick<Playlist, 'id' | 'name' | 'description' | 'metadata' | 'is_public' | 'is_ordered' | 'course_code' | 'unit_code'> & Partial<Pick<Playlist, 'tags'>>;

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function isTvCollection(item: TvFields) {
  return item.is_public && !item.is_ordered && !item.course_code && !item.unit_code && record(item.metadata).section === 'tv-tube';
}

/** A source-backed editorial universe, not a title or creator-name guess. */
export function isDiaTvCollection(item: TvFields) {
  if (!isTvCollection(item)) return false;
  if (item.tags?.some(tag => tag.trim().toLowerCase() === 'diatv')) return true;
  const source = record(item.metadata).official_program_url;
  if (typeof source !== 'string') return false;
  try {
    const url = new URL(source);
    return url.protocol === 'https:' && url.hostname === 'diatv.live' && !url.username && !url.password && url.pathname.startsWith('/programas/');
  } catch {
    return false;
  }
}

export function isTvFilmCollection(item: TvFields) {
  return isTvCollection(item) && record(item.metadata).format === 'cinema';
}

export function tvFilmKind(item: TvFields) {
  switch (record(item.metadata).collection_kind) {
    case 'feature_film_collection': return 'features';
    case 'short_film_collection': return 'shorts';
    case 'documentary_collection': return 'documentaries';
    default: return 'otherFilms';
  }
}

export function tvSeries(item: TvFields): string {
  const series = record(item.metadata).series;
  return typeof series === 'string' && series.trim() ? series.trim() : item.name;
}

export function tvSeason(item: TvFields): number | undefined {
  const season = record(item.metadata).season;
  return typeof season === 'number' && Number.isInteger(season) && season > 0 ? season : undefined;
}

export function publicCoverUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2048) return undefined;
  try {
    const url = new URL(value.trim());
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {
    // Invalid URLs fall back to the existing thumbnail.
  }
  return undefined;
}

export function tvCoverUrl(item: Pick<Playlist, 'metadata'>): string | undefined {
  return publicCoverUrl(record(item.metadata).tv_cover_url);
}

export function tvArtwork(item: Pick<Playlist, 'metadata' | 'thumbnail_url' | 'preview_video_thumbnail_url'>,
  thumbnail = item.thumbnail_url || item.preview_video_thumbnail_url || undefined) {
  const cover = tvCoverUrl(item);
  return { src: cover ?? thumbnail, fallbackSrc: cover ? thumbnail : undefined };
}

export function withTvCoverUrl(metadata: Json, value: string): Json {
  const next = metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? { ...metadata } : {};
  const url = publicCoverUrl(value);
  if (url) next.tv_cover_url = url;
  else delete next.tv_cover_url;
  return next;
}

function priority(item: TvFields) {
  const p = record(item.metadata).editorial_priority;
  return typeof p === 'number' && Number.isFinite(p) ? p : 100;
}

const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function matchesTvFilm(query: string, title: string, collectionName: string) {
  return normalize(title + ' ' + collectionName).includes(normalize(query));
}

// Editorial discovery facets reuse existing catalog tags. They are intentionally
// overlapping: a comedy web series can appear in both comedy and fiction.
export const TV_GENRES = ['reality', 'food', 'comedy', 'fiction', 'interviews', 'cinema', 'nostalgia'] as const;
export type TvGenre = typeof TV_GENRES[number];
const genreTags: Record<TvGenre, readonly string[]> = {
  reality: ['reality', 'reality show'],
  food: ['gastronomia', 'culinaria'],
  comedy: ['humor', 'comedia', 'esquetes', 'improviso'],
  fiction: ['webnovela', 'sitcom', 'ficcao', 'serie'],
  interviews: ['entrevistas', 'entrevista', 'talk show'],
  cinema: ['cinema', 'curtas', 'curta-metragem', 'documentario', 'cinema brasileiro'],
  nostalgia: ['nostalgia'],
};

export function readTvGenre(value: string | null): TvGenre | undefined {
  return TV_GENRES.find(genre => genre === value);
}

export function matchesTvGenre(item: TvFields, genre?: TvGenre) {
  if (!isTvCollection(item)) return false;
  if (!genre) return true;
  if (genre === 'nostalgia') return !isTvFilmCollection(item) && record(item.metadata).editorial_theme === 'nostalgia-anos-2000';
  const tags = Array.isArray(item.tags) ? item.tags.map(normalize) : [];
  return genreTags[genre].some(tag => tags.includes(tag));
}

export function availableTvGenres(items: readonly TvFields[]) {
  return TV_GENRES.map(genre => ({ genre, count: items.filter(item => matchesTvGenre(item, genre)).length }))
    .filter(facet => facet.count > 0);
}

export const TV_COLLECTION_FORMATS = ['episodes', 'archive', 'special', 'extras', 'clips', 'music', 'other'] as const;
export type TvCollectionFormat = typeof TV_COLLECTION_FORMATS[number];
export type TvEditorialFilters = { year?: string; format?: TvCollectionFormat; credit?: string };

export function readTvCredit(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const name = value.trim();
  if (name.length === 0 || name.length > 120) return undefined;
  for (let i = 0; i < name.length; i++) {
    const code = name.charCodeAt(i);
    if (code < 32 || code === 127) return undefined;
  }
  return name;
}

/** Programme-level credits only: never infer a person from tags or uploader names. */
export function tvEditorialCredits(item: TvFields): string[] {
  const people = record(item.metadata).editorial_people;
  if (!Array.isArray(people)) return [];
  return [...new Set(people.flatMap(value => {
    const person = record(value);
    const name = readTvCredit(person.name);
    return name && person.scope === 'programme' && (person.role === 'presenter' || person.role === 'panelist' || person.role === 'judge') ? [name] : [];
  }))];
}

export function availableTvCredits(items: readonly TvFields[]) {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (!isTvCollection(item) || isTvFilmCollection(item)) continue;
    for (const name of tvEditorialCredits(item)) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].sort(([a],[b]) => a.localeCompare(b));
}

export function readTvYear(value: unknown): string | undefined {
  if (value === 'unknown') return 'unknown';
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  return /^(18|19|20)\d{2}$/.test(text) ? text : undefined;
}

export function tvCollectionYear(item: TvFields): string {
  return readTvYear(record(item.metadata).year) ?? 'unknown';
}

export function readTvCollectionFormat(value: unknown): TvCollectionFormat | undefined {
  return TV_COLLECTION_FORMATS.find(format => format === value);
}

export function tvCollectionFormat(item: TvFields): TvCollectionFormat {
  switch (record(item.metadata).collection_kind) {
    case 'season': case 'series': case 'episodes': case 'full_episode_collection': return 'episodes';
    case 'archive': return 'archive';
    case 'special': case 'special_collection': return 'special';
    case 'extras': return 'extras';
    case 'clips': case 'clips_and_compilations': case 'episode_compilation': case 'compilation': case 'segments': case 'shorts': return 'clips';
    case 'music': case 'soundtrack': return 'music';
    default: return 'other';
  }
}

export function availableTvEditorialFacets(items: readonly TvFields[]) {
  const years = new Map<string, number>();
  const formats = new Map<TvCollectionFormat, number>();
  for (const item of items) {
    if (!isTvCollection(item) || isTvFilmCollection(item)) continue;
    const year = tvCollectionYear(item);
    const format = tvCollectionFormat(item);
    years.set(year, (years.get(year) ?? 0) + 1);
    formats.set(format, (formats.get(format) ?? 0) + 1);
  }
  return {
    years: [...years].sort(([a],[b]) => a === 'unknown' ? 1 : b === 'unknown' ? -1 : Number(b) - Number(a)),
    formats: TV_COLLECTION_FORMATS.flatMap(format => formats.has(format) ? [[format, formats.get(format)!] as const] : []),
  };
}

export function groupTvCollections<T extends TvFields>(items: readonly T[], search = '', genre?: TvGenre, filters: TvEditorialFilters = {}) {
  const query = normalize(search);
  const groups = new Map<string, T[]>();
  for (const item of items) {
    if (!matchesTvGenre(item, genre) || !normalize([item.name, tvSeries(item), item.description ?? '', ...(item.tags ?? [])].join(' ')).includes(query)) continue;
    if (filters.year && tvCollectionYear(item) !== filters.year) continue;
    if (filters.format && tvCollectionFormat(item) !== filters.format) continue;
    if (filters.credit && !tvEditorialCredits(item).includes(filters.credit)) continue;
    const series = tvSeries(item);
    const group = groups.get(series) ?? [];
    group.push(item);
    groups.set(series, group);
  }
  return [...groups.entries()].map(([series, entries]) => ({
    series,
    entries: entries.sort((a, b) => (tvSeason(a) ?? Infinity) - (tvSeason(b) ?? Infinity) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
    priority: Math.min(...entries.map(priority)),
  })).sort((a, b) => a.priority - b.priority || a.series.localeCompare(b.series));
}

/** Preserve the exact catalog series name in shareable links, avoiding slug collisions. */
export function tvProgramRoute(series: string, universe?: 'diatv') {
  const params = new URLSearchParams({ program: series });
  if (universe) params.set('universe', universe);
  return '/tv-tube?' + params.toString();
}
