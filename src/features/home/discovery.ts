import type { HomeHeroVideo } from '@/entities/home/home.types';

const CULTURE_ORDER = ['memes-iconicos', 'cultura', 'musica', 'receitas-tradicionais', 'design', 'tech', 'tutoriais-antigos', 'educacao', 'matematica', 'nao-classificados'];
export const leisureCategorySlugs = ['cultura', 'musica', 'receitas-tradicionais', 'design'];

export function orderDiscoveryCategories<T extends { slug: string; name: string }>(categories: T[]): T[] {
  const rank = (slug: string) => { const i = CULTURE_ORDER.indexOf(slug); return i < 0 ? CULTURE_ORDER.length - 1 : i; };
  return [...categories].sort((a, b) => rank(a.slug) - rank(b.slug) || a.name.localeCompare(b.name));
}

/** Round-robin across real categories so one large academic category cannot monopolize the feed. */
export function mixDiscoveryVideos(videos: HomeHeroVideo[], limit = 12): HomeHeroVideo[] {
  const groups = new Map<string, HomeHeroVideo[]>();
  const seen = new Set<string>();
  for (const video of videos) {
    if (seen.has(video.id)) continue;
    seen.add(video.id);
    const key = video.category_slug || '';
    const group = groups.get(key) ?? [];
    group.push(video);
    groups.set(key, group);
  }
  const result: HomeHeroVideo[] = [];
  while (result.length < limit) {
    let added = false;
    for (const group of groups.values()) {
      const item = group.shift();
      if (!item) continue;
      result.push(item);
      added = true;
      if (result.length === limit) break;
    }
    if (!added) break;
  }
  return result;
}
export function categoryRoute(ids: string[]): string {
  return ids.length ? '/videos?' + new URLSearchParams({ category: ids.join(',') }).toString() : '/videos';
}
