import { describe, expect, it, vi, beforeEach } from 'vitest';
import { chaosCategoryOrder, sampleOffset, chaosRoute, discoverChaosVideo } from './chaosDiscovery';
import { countPlayableCategoryVideos, listVideos } from '@/entities/video/video.api';
import type { VideoWithCategory } from '@/entities/video/video.types';

vi.mock('@/entities/video/video.api', () => ({ countPlayableCategoryVideos: vi.fn(), listVideos: vi.fn() }));
const categories = [{id:'m',slug:'memes-iconicos'}, {id:'c',slug:'cultura'}, {id:'a',slug:'matematica'}];
const video = (id: string, title: string) => ({id, slug:id, title, youtube_id:'abcdefghijk'} as VideoWithCategory);
beforeEach(() => { vi.resetAllMocks(); sessionStorage.clear(); });
describe('chaos discovery', () => {
  it('only includes leisure categories and postpones the current one', () => {
    expect(chaosCategoryOrder(categories, 'm', () => 0)).toEqual(['c','m']);
  });
  it('samples across the catalog and stays within the count', () => {
    expect(sampleOffset(5,12,()=>0.99)).toBe(0);
    expect(sampleOffset(100,12,()=>0.999)).toBe(88);
    expect(chaosRoute(video('a','Title'))).toBe('/videos/a?mode=chaos');
  });
  it('falls back to another category without returning the current video or placeholders', async () => {
    vi.mocked(countPlayableCategoryVideos).mockResolvedValue(2);
    vi.mocked(listVideos).mockResolvedValueOnce([video('current','Current'),video('placeholder','abcdefghijk')]).mockResolvedValueOnce([video('next','A gem')]);
    expect((await discoverChaosVideo(categories,'current','m'))?.id).toBe('next');
    expect(listVideos).toHaveBeenCalledTimes(2);
  });
  it('never falls back to academic categories', async () => {
    expect(await discoverChaosVideo([{id:'a',slug:'matematica'}])).toBeUndefined();
    expect(listVideos).not.toHaveBeenCalled();
  });
});
