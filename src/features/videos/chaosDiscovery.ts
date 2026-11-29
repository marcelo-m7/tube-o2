import { getVideoRoute } from '@/entities/video/video.routes';
import { countPlayableCategoryVideos, listVideos } from '@/entities/video/video.api';
import { leisureCategorySlugs, surpriseVideo } from '@/features/home/discovery';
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
      const valid = videos.filter(video => video.id !== currentVideoId && !!video.youtube_id && !!video.title?.trim() && video.title.trim() !== video.youtube_id);
      const choice = surpriseVideo(valid);
      if (choice) return choice;
    } catch (error) {
      lastError = error;
    }
  }
  if (!successfulRead && lastError) throw lastError;
  return undefined;
}
