import { getVideoRoute } from '@/entities/video/video.routes';
import { countPlayableCategoryVideos, listVideos } from '@/entities/video/video.api';
import { leisureCategorySlugs, chooseSurpriseVideo, recentSurpriseIds, rememberSurpriseVideo, isDiscoveryVideo } from '@/features/home/discovery';
import type { VideoWithCategory } from '@/entities/video/video.types';

export const chaosLenses = ['memes-iconicos', ...leisureCategorySlugs];

export function readChaosLens(value: string | null | undefined): string | undefined {
  return value && chaosLenses.includes(value) ? value : undefined;
}

export function chaosCategoryOrder(categories: { id: string; slug: string }[], currentCategoryId?: string | null, random = Math.random, lens?: string) {
  const validLens = readChaosLens(lens);
  const ids = [...new Set(categories.filter(c => chaosLenses.includes(c.slug) && (!validLens || c.slug === validLens)).map(c => c.id))];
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

export function chaosRoute(video: Pick<VideoWithCategory, 'id' | 'slug'>, lens?: string) {
  const params = new URLSearchParams({ mode: 'chaos' });
  const validLens = readChaosLens(lens);
  if (validLens) params.set('chaosTheme', validLens);
  return getVideoRoute(video) + '?' + params.toString();
}

export async function discoverChaosVideo(categories: { id: string; slug: string }[], currentVideoId?: string, currentCategoryId?: string | null, lens?: string, currentYouTubeId?: string) {
  const order = chaosCategoryOrder(categories, currentCategoryId, Math.random, lens);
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
      const valid = videos.filter(video => video.id !== currentVideoId && video.youtube_id !== currentYouTubeId && isDiscoveryVideo(video));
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
