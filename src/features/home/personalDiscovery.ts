import type { Favorite } from '@/entities/favorite/favorite.types';
import type { VideoWithCategory } from '@/entities/video/video.types';
import { isDiscoveryVideo } from './discovery';
import { normalizeRelatedTags, relatedSearchTags } from '@/entities/video/relatedVideos';

export function favoriteCategoryIds(favorites: Favorite[], limit = 3) {
  const counts = new Map<string,number>();
  for (const favorite of favorites) {
    const id = favorite.video?.category_id;
    if (id) counts.set(id,(counts.get(id) ?? 0)+1);
  }
  return [...counts].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,limit).map(([id])=>id);
}

const normalizeChannel = (channel?: string | null) => channel?.trim().toLowerCase() ?? '';
const isNamedCreator = (name: string) => !!name && !/^(youtube|unknown channel|canal desconhecido|unknown|canal não confirmado|tube o2 smoke test)$/i.test(name);
export function favoriteCreatorNames(favorites: Favorite[], limit = 2) {
  const counts = new Map<string,{name:string;count:number}>();
  for(const favorite of favorites) {
    const name = favorite.video?.channel_name?.trim() ?? '';
    if(!isNamedCreator(name)) continue;
    const key = normalizeChannel(name);
    const current = counts.get(key);
    counts.set(key,{name:current?.name ?? name,count:(current?.count ?? 0)+1});
  }
  return [...counts.values()].sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name)).slice(0,limit).map(x=>x.name);
}

export type DiscoveryMode = 'mixed' | 'creators' | 'discover';

/** Interleave sources, prioritizing underrepresented named creators before repeating one. */
export function personalPicks(favorites: Favorite[], candidates: VideoWithCategory[][], limit = 6, mode: DiscoveryMode = 'mixed') {
  const excluded = new Set(favorites.map(favorite => favorite.video_id));
  const channels = new Set(favoriteCreatorNames(favorites, Number.MAX_SAFE_INTEGER).map(normalizeChannel));
  const seenYouTube = new Set(favorites.map(favorite => favorite.video?.youtube_id).filter(Boolean));
  const eligible = (candidate: VideoWithCategory) => {
    if (excluded.has(candidate.id) || !isDiscoveryVideo(candidate) || seenYouTube.has(candidate.youtube_id)) return false;
    const channel = normalizeChannel(candidate.channel_name);
    if (mode === 'discover') return isNamedCreator(channel) && !channels.has(channel);
    if (mode === 'creators') return channels.has(channel);
    return true;
  };
  const pools = candidates.map(pool => pool.filter(eligible).sort((a,b) =>
    Number(channels.has(normalizeChannel(b.channel_name))) - Number(channels.has(normalizeChannel(a.channel_name)))));
  const counts = new Map<string, number>();
  const picks: VideoWithCategory[] = [];
  while (picks.length < limit) {
    let found = false;
    for (const pool of pools) {
      // Discard entries invalidated by an earlier selection without losing this pool's turn.
      for (let i = pool.length - 1; i >= 0; i--) {
        if (!eligible(pool[i])) pool.splice(i, 1);
      }
      if (!pool.length) continue;
      const named = pool.filter(candidate => isNamedCreator(normalizeChannel(candidate.channel_name)));
      const choices = named.length ? named : pool;
      const score = (candidate: VideoWithCategory) => counts.get(normalizeChannel(candidate.channel_name)) ?? 0;
      const candidate = choices.reduce((best, current) => score(current) < score(best) ? current : best);
      pool.splice(pool.indexOf(candidate), 1);
      excluded.add(candidate.id);
      if (candidate.youtube_id) seenYouTube.add(candidate.youtube_id);
      const channel = normalizeChannel(candidate.channel_name);
      counts.set(channel, (counts.get(channel) ?? 0) + 1);
      picks.push(candidate);
      found = true;
      if (picks.length === limit) break;
    }
    if (!found) break;
  }
  return picks;
}

/** Count each topic once per favorite; prefer specific editorial labels over generic ones. */
export function favoriteTopicNames(tagSets: readonly (readonly string[])[], limit = 3): string[] {
  const counts = new Map<string, { name: string; count: number }>();
  for (const tags of tagSets) {
    const perVideo = new Map<string, string>();
    for (const tag of normalizeRelatedTags(tags)) {
      if (!perVideo.has(tag.toLowerCase())) perVideo.set(tag.toLowerCase(), tag);
    }
    for (const [key, name] of perVideo) {
      const previous = counts.get(key);
      counts.set(key, { name: previous?.name ?? name, count: (previous?.count ?? 0) + 1 });
    }
  }
  const searchable = new Set(relatedSearchTags([...counts.values()].map(item => item.name)));
  return [...counts.values()].filter(item => searchable.has(item.name))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, Math.max(0, limit)).map(item => item.name);
}
