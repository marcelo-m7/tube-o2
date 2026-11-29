import type { Favorite } from '@/entities/favorite/favorite.types';
import type { VideoWithCategory } from '@/entities/video/video.types';

export function favoriteCategoryIds(favorites: Favorite[], limit = 3) {
  const counts = new Map<string,number>();
  for (const favorite of favorites) {
    const id = favorite.video?.category_id;
    if (id) counts.set(id,(counts.get(id) ?? 0)+1);
  }
  return [...counts].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,limit).map(([id])=>id);
}

export function personalPicks(favorites: Favorite[], candidates: VideoWithCategory[][], limit = 6) {
  const excluded = new Set(favorites.map(favorite=>favorite.video_id));
  const channels = new Set(favorites.flatMap(favorite=>favorite.video?.channel_name ? [favorite.video.channel_name.trim().toLowerCase()] : []));
  const pools = candidates.map(pool => [...pool].sort((a,b)=>Number(channels.has(b.channel_name.trim().toLowerCase()))-Number(channels.has(a.channel_name.trim().toLowerCase()))));
  const picks: VideoWithCategory[] = [];
  while (picks.length < limit) {
    let found = false;
    for (const pool of pools) {
      const candidate = pool.shift();
      if (!candidate) continue;
      found = true;
      if (excluded.has(candidate.id) || !candidate.title?.trim() || candidate.title.trim() === candidate.youtube_id) continue;
      excluded.add(candidate.id);
      picks.push(candidate);
      if (picks.length === limit) break;
    }
    if (!found) break;
  }
  return picks;
}
