import type { Playlist } from './playlist.types';

type TvFields = Pick<Playlist, 'id' | 'name' | 'description' | 'metadata' | 'is_public' | 'is_ordered' | 'course_code' | 'unit_code'> & Partial<Pick<Playlist, 'tags'>>;

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function isTvCollection(item: TvFields) {
  return item.is_public && !item.is_ordered && !item.course_code && !item.unit_code && record(item.metadata).section === 'tv-tube';
}

export function tvSeries(item: TvFields): string {
  const series = record(item.metadata).series;
  return typeof series === 'string' && series.trim() ? series.trim() : item.name;
}

export function tvSeason(item: TvFields): number | undefined {
  const season = record(item.metadata).season;
  return typeof season === 'number' && Number.isInteger(season) && season > 0 ? season : undefined;
}

export function tvCoverPath(item: TvFields): string | undefined {
  const cover = record(record(item.metadata).tv_cover);
  const path = cover.path;
  // Only service-owned object paths belonging to this collection are accepted.
  return cover.status === 'ready' && typeof path === 'string' && path.startsWith(item.id + '/')
    && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i.test(path) ? path : undefined;
}

function priority(item: TvFields) {
  const p = record(item.metadata).editorial_priority;
  return typeof p === 'number' && Number.isFinite(p) ? p : 100;
}

const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Editorial discovery facets reuse existing catalog tags. They are intentionally
// overlapping: a comedy web series can appear in both comedy and fiction.
export const TV_GENRES = ['reality', 'food', 'comedy', 'fiction', 'interviews', 'cinema'] as const;
export type TvGenre = typeof TV_GENRES[number];
const genreTags: Record<TvGenre, readonly string[]> = {
  reality: ['reality', 'reality show'],
  food: ['gastronomia', 'culinaria'],
  comedy: ['humor', 'comedia', 'esquetes', 'improviso'],
  fiction: ['webnovela', 'sitcom', 'ficcao', 'serie'],
  interviews: ['entrevistas', 'entrevista', 'talk show'],
  cinema: ['cinema', 'curtas', 'curta-metragem', 'documentario', 'cinema brasileiro'],
};

export function readTvGenre(value: string | null): TvGenre | undefined {
  return TV_GENRES.find(genre => genre === value);
}

export function matchesTvGenre(item: TvFields, genre?: TvGenre) {
  if (!isTvCollection(item)) return false;
  if (!genre) return true;
  const tags = Array.isArray(item.tags) ? item.tags.map(normalize) : [];
  return genreTags[genre].some(tag => tags.includes(tag));
}

export function availableTvGenres(items: readonly TvFields[]) {
  return TV_GENRES.map(genre => ({ genre, count: items.filter(item => matchesTvGenre(item, genre)).length }))
    .filter(facet => facet.count > 0);
}

export function groupTvCollections<T extends TvFields>(items: readonly T[], search = '', genre?: TvGenre) {
  const query = normalize(search);
  const groups = new Map<string, T[]>();
  for (const item of items) {
    if (!matchesTvGenre(item, genre) || !normalize([item.name, tvSeries(item), item.description ?? '', ...(item.tags ?? [])].join(' ')).includes(query)) continue;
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
export function tvProgramRoute(series: string) {
  return '/tv-tube?' + new URLSearchParams({ program: series }).toString();
}
