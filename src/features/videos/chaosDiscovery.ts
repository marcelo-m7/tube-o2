import { getVideoRoute } from '@/entities/video/video.routes';
import { countPlayableCategoryVideos, listVideos } from '@/entities/video/video.api';
import { leisureCategorySlugs, chooseSurpriseVideo, recentSurpriseIds, rememberSurpriseVideo } from '@/features/home/discovery';
import type { VideoWithCategory } from '@/entities/video/video.types';

export function chaosCategoryOrder(categories: { id: string; slug: string }[], currentCategoryId?: string | null, random = Math.random) {
  const ids = [...new Set(categories.filter(c => c.slug === 'memes-iconicos' || leisureCategorySlugs.includes(c.slug)).map(c => c.id))];
  const shuffled = ids.filter(id => id !== currentCategoryId);
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  if (currentCategoryId && ids.includes(currentCategoryId)) shuffled.push(currentCategoryId);
  return shuffled;
}

export function sampleOffset(count: number, size: number, random = Math.random) {
  return Math.floor(random() * Math.max(1, count - size + 1));
}

export function chaosRoute(video: Pick<VideoWithCategory, 'id' | 'slug'>) {
  return getVideoRoute(video) + '?mode=chaos';
}

export async function discoverChaosVideo(categories: { id: string; slug: string }[], currentVideoId?: string, currentCategoryId?: string | null) {
  const order = chaosCategoryOrder(categories, currentCategoryId);
  const recent = recentSurpriseIds();
  const recentSet = new Set(recent);
  const fallback: VideoWithCategory[] = [];
  let lastError: unknown;
  let successfulRead = false;
  for (const categoryId of order) {
    try {
      const count = await countPlayableCategoryVideos(categoryId);
      if (!count) { successfulRead = true; continue; }
      const limit = 12;
      const offset = sampleOffset(count, limit);
      let videos = await listVideos({ categoryId, limit, offset, includeEnrichment: false });
      if (!videos.length && offset > 0) videos = await listVideos({ categoryId, limit, includeEnrichment: false });
      successfulRead = true;
      const valid = videos.filter(video => video.id !== currentVideoId && !!video.youtube_id && !!video.title?.trim() && video.title.trim() !== video.youtube_id && video.channel_name !== 'Tube O2 smoke test');
      const fresh = valid.filter(video => !recentSet.has(video.id));
      const choice = chooseSurpriseVideo(fresh);
      if (choice) {
        rememberSurpriseVideo(choice.id);
        return choice;
      }
      fallback.push(...valid);
    } catch (error) {
      lastError = error;
    }
  }
  if (!successfulRead && lastError) throw lastError;
  // Only repeat a previously suggested video after checking all sampled categories.
  const oldest = [...new Map(fallback.map(video => [video.id, video])).values()]
    .sort((a,b) => recent.indexOf(b.id) - recent.indexOf(a.id))[0];
  if (oldest) rememberSurpriseVideo(oldest.id);
  return oldest;
}
