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

/** Select a result not recently offered, excluding the current hero when possible. */
export function chooseSurpriseVideo<T extends { id: string }>(videos: T[], recentIds: string[] = [], excludedId?: string, random = Math.random): T | undefined {
  const unique = [...new Map(videos.map((video) => [video.id, video])).values()];
  const alternatives = unique.filter((video) => video.id !== excludedId);
  const pool = alternatives.length ? alternatives : unique;
  const fresh = pool.filter((video) => !recentIds.includes(video.id));
  const candidates = fresh.length ? fresh : pool;
  return candidates[Math.floor(random() * candidates.length)];
}

const SURPRISE_HISTORY_KEY = 'tube-o2-surprise-history';
const SURPRISE_HISTORY_LIMIT = 24;

/** Session-local history shared by surprise and chaos discovery. */
export function recentSurpriseIds(): string[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(SURPRISE_HISTORY_KEY) ?? '[]');
    if (Array.isArray(parsed)) return [...new Set(parsed.filter((value): value is string => typeof value === 'string'))].slice(0, SURPRISE_HISTORY_LIMIT);
  } catch { /* Browsing still works without storage. */ }
  return [];
}

export function rememberSurpriseVideo(id: string) {
  try {
    const recent = recentSurpriseIds();
    sessionStorage.setItem(SURPRISE_HISTORY_KEY, JSON.stringify([id, ...recent.filter(value => value !== id)].slice(0, SURPRISE_HISTORY_LIMIT)));
  } catch { /* Browsing still works without storage. */ }
}

/** Keep only a short session-local history; storage denial never blocks discovery. */
export function surpriseVideo<T extends { id: string }>(videos: T[], excludedId?: string): T | undefined {
  const choice = chooseSurpriseVideo(videos, recentSurpriseIds(), excludedId);
  if (choice) rememberSurpriseVideo(choice.id);
  return choice;
}

/** Keep incomplete metadata and explicit test fixtures out of public discovery rails. */
export function isDiscoveryVideo(video: {title?: string | null; youtube_id?: string | null; channel_name?: string | null}) {
  const title = video.title?.trim();
  const youtubeId = video.youtube_id?.trim();
  return !!title && !!youtubeId && title !== youtubeId && video.channel_name?.trim().toLowerCase() !== 'tube o2 smoke test';
}

/** First real video per distinct creator in the current discovery sample. */
export function discoverCreators(videos: HomeHeroVideo[], limit = 8) {
  const seen = new Set<string>();
  const result: {name: string; video: HomeHeroVideo}[] = [];
  for (const video of videos) {
    const name = video.channel_name?.trim();
    if (!name || /^(youtube|unknown channel|canal desconhecido|unknown|canal não confirmado|tube o2 smoke test)$/i.test(name) || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    result.push({name, video});
    if (result.length >= limit) break;
  }
  return result;
}

/** A bounded editorial composition from the already fetched sample, excluding the current billboard. */
export function selectEditorialVideos(videos: HomeHeroVideo[], hero?: HomeHeroVideo): HomeHeroVideo[] {
  const seen = new Set<string>();
  const candidates = videos.filter(video => {
    if (!isDiscoveryVideo(video) || video.id === hero?.id || video.youtube_id === hero?.youtube_id || seen.has(video.youtube_id)) return false;
    seen.add(video.youtube_id);
    return true;
  });
  return mixDiscoveryVideos(candidates, 4);
}
