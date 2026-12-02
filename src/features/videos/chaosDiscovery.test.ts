import { describe, expect, it, vi, beforeEach } from 'vitest';
import { chaosCategoryOrder, sampleOffset, chaosRoute, discoverChaosVideo, readChaosLens } from './chaosDiscovery';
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
  it('checks other categories before repeating a previously suggested video', async () => {
    sessionStorage.setItem('tube-o2-surprise-history', JSON.stringify(['seen']));
    vi.mocked(countPlayableCategoryVideos).mockResolvedValue(2);
    vi.mocked(listVideos).mockResolvedValueOnce([video('seen','Seen')]).mockResolvedValueOnce([video('fresh','Fresh')]);
    expect((await discoverChaosVideo(categories,'current','m'))?.id).toBe('fresh');
    expect(listVideos).toHaveBeenCalledTimes(2);
    expect(JSON.parse(sessionStorage.getItem('tube-o2-surprise-history') ?? '[]')).toEqual(['fresh','seen']);
  });
  it('chooses the least recently offered sampled video if all candidates were seen', async () => {
    sessionStorage.setItem('tube-o2-surprise-history', JSON.stringify(['newest','oldest']));
    vi.mocked(countPlayableCategoryVideos).mockResolvedValue(2);
    vi.mocked(listVideos).mockResolvedValueOnce([video('newest','Newest')]).mockResolvedValueOnce([video('oldest','Oldest')]);
    expect((await discoverChaosVideo(categories,'current','m'))?.id).toBe('oldest');
    expect(listVideos).toHaveBeenCalledTimes(2);
  });
  it('never suggests a historical smoke-test fixture', async () => {
    vi.mocked(countPlayableCategoryVideos).mockResolvedValue(1);
    vi.mocked(listVideos).mockResolvedValue([{...video('test','Non educational smoke test'),channel_name:'Tube O2 smoke test'}]);
    expect(await discoverChaosVideo(categories)).toBeUndefined();
  });
  it('never falls back to academic categories', async () => {
    expect(await discoverChaosVideo([{id:'a',slug:'matematica'}])).toBeUndefined();
    expect(listVideos).not.toHaveBeenCalled();
  });
});

describe('cultural discovery themes', () => {
  it('only accepts supported themes and preserves them in the URL', () => {
    expect(readChaosLens('cultura')).toBe('cultura');
    expect(readChaosLens('matematica')).toBeUndefined();
    expect(chaosRoute(video('a','Title'), 'cultura')).toBe('/videos/a?mode=chaos&chaosTheme=cultura');
    expect(chaosRoute(video('a','Title'), 'matematica')).toBe('/videos/a?mode=chaos');
    expect(chaosCategoryOrder(categories, 'm', () => 0, 'cultura')).toEqual(['c']);
  });
  it('does not silently switch themes when the selected category is empty', async () => {
    vi.mocked(countPlayableCategoryVideos).mockResolvedValue(0);
    expect(await discoverChaosVideo(categories, undefined, undefined, 'cultura')).toBeUndefined();
    expect(countPlayableCategoryVideos).toHaveBeenCalledTimes(1);
    expect(countPlayableCategoryVideos).toHaveBeenCalledWith('c');
    expect(listVideos).not.toHaveBeenCalled();
  });
  it('skips source duplicates and case-insensitive smoke-test fixtures', async () => {
    vi.mocked(countPlayableCategoryVideos).mockResolvedValue(3);
    vi.mocked(listVideos).mockResolvedValue([
      video('duplicate','Duplicate'),
      {...video('test','Test'), youtube_id:'otherid1234', channel_name:' tube o2 SMOKE TEST '},
      {...video('fresh','Fresh'), youtube_id:'freshid1234'},
    ]);
    expect((await discoverChaosVideo(categories,'current','m','cultura','abcdefghijk'))?.id).toBe('fresh');
  });
});
