import type { Json } from '@/integrations/supabase/types';
import type { Playlist } from './playlist.types';

export const tvFilmsRoute = '/tv-tube?view=films';

type TvFields = Pick<Playlist, 'id' | 'name' | 'description' | 'metadata' | 'is_public' | 'is_ordered' | 'course_code' | 'unit_code'>;

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function isTvCollection(item: TvFields) {
  return item.is_public && !item.is_ordered && !item.course_code && !item.unit_code && record(item.metadata).section === 'tv-tube';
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

export function groupTvCollections<T extends TvFields>(items: readonly T[], search = '') {
  const query = normalize(search);
  const groups = new Map<string, T[]>();
  for (const item of items) {
    if (!isTvCollection(item) || !normalize([item.name, tvSeries(item), item.description ?? ''].join(' ')).includes(query)) continue;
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
