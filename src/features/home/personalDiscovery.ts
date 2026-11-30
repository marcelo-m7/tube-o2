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

export function personalPicks(favorites: Favorite[], candidates: VideoWithCategory[][], limit = 6) {
  const excluded = new Set(favorites.map(favorite=>favorite.video_id));
  const channels = new Set(favoriteCreatorNames(favorites,Number.MAX_SAFE_INTEGER).map(normalizeChannel));
  const pools = candidates.map(pool => [...pool].sort((a,b)=>Number(channels.has(normalizeChannel(b.channel_name)))-Number(channels.has(normalizeChannel(a.channel_name)))));
  const seenYouTube = new Set(favorites.map(favorite=>favorite.video?.youtube_id).filter(Boolean));
  const picks: VideoWithCategory[] = [];
  while (picks.length < limit) {
    let found = false;
    for (const pool of pools) {
      const candidate = pool.shift();
      if (!candidate) continue;
      found = true;
      if (excluded.has(candidate.id) || !isDiscoveryVideo(candidate)) continue;
      if (candidate.youtube_id && seenYouTube.has(candidate.youtube_id)) continue;
      excluded.add(candidate.id);
      if(candidate.youtube_id) seenYouTube.add(candidate.youtube_id);
      picks.push(candidate);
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
