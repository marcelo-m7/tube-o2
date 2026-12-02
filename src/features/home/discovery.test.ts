import { describe, expect, it } from 'vitest';
import type { HomeHeroVideo } from '@/entities/home/home.types';
import { categoryRoute, discoverCreators, isDiscoveryVideo, chooseSurpriseVideo, recentSurpriseIds, rememberSurpriseVideo, mixDiscoveryVideos, orderDiscoveryCategories, selectEditorialVideos } from './discovery';
const video = (id: string, category_slug: string) => ({id, category_slug} as HomeHeroVideo);
describe('culture-first discovery', () => {
  it('keeps memes visible even when academic categories have many videos', () => {
    const categories = [{slug:'matematica',name:'Math'}, {slug:'memes-iconicos',name:'Memes'}, {slug:'cultura',name:'Culture'}, {slug:'new-category',name:'New'}];
    expect(orderDiscoveryCategories(categories).map(x => x.slug)).toEqual(['memes-iconicos','cultura','matematica','new-category']);
  });
  it('mixes real categories without duplicate videos', () => {
    expect(mixDiscoveryVideos([video('m1','math'),video('m2','math'),video('m1','math'),video('c1','culture'),video('j1','memes')],4).map(v=>v.id)).toEqual(['m1','c1','j1','m2']);
  });
  it('avoids recently offered videos and the hero until the pool is exhausted', () => {
    const candidates = [video('hero','memes'), video('seen','culture'), video('fresh','music')];
    expect(chooseSurpriseVideo(candidates, ['seen'], 'hero', () => 0)?.id).toBe('fresh');
    expect(chooseSurpriseVideo(candidates, ['seen','fresh'], 'hero', () => 0)?.id).toBe('seen');
    expect(chooseSurpriseVideo([], [], undefined, () => 0)).toBeUndefined();
  });
  it('keeps bounded, deduplicated session history and tolerates invalid stored data', () => {
    sessionStorage.setItem('tube-o2-surprise-history', '{invalid');
    expect(recentSurpriseIds()).toEqual([]);
    for (let i=0; i<30; i++) rememberSurpriseVideo(String(i));
    expect(recentSurpriseIds()).toHaveLength(24);
    expect(recentSurpriseIds()[0]).toBe('29');
    rememberSurpriseVideo('12');
    expect(recentSurpriseIds()[0]).toBe('12');
    expect(recentSurpriseIds().filter(id=>id==='12')).toHaveLength(1);
    sessionStorage.removeItem('tube-o2-surprise-history');
  });
  it('excludes placeholder creators and deduplicates sampled channels', () => {
    expect(discoverCreators([{...video('a','memes'),channel_name:'Lorelay Fox'}, {...video('b','culture'),channel_name:'lorelay fox'}, {...video('c','music'),channel_name:'YouTube'}, {...video('d','music'),channel_name:'Tiny Desk Brasil'}]).map(x => x.name)).toEqual(['Lorelay Fox','Tiny Desk Brasil']);
  });
  it('keeps test fixtures and unresolved titles out of discovery rails', () => {
    expect(isDiscoveryVideo({title:'Real video',youtube_id:'abc',channel_name:'Diva Depressão'})).toBe(true);
    expect(isDiscoveryVideo({title:'abc',youtube_id:'abc',channel_name:'YouTube'})).toBe(false);
    expect(isDiscoveryVideo({title:' ',youtube_id:'abc'})).toBe(false);
    expect(isDiscoveryVideo({title:'Smoke test',youtube_id:'abc',channel_name:' Tube O2 smoke test '})).toBe(false);
    expect(isDiscoveryVideo({title:'Real title',youtube_id:''})).toBe(false);
    expect(discoverCreators([{...video('a','cultura'),channel_name:'Canal não confirmado'}, {...video('b','cultura'),channel_name:'Tube O2 smoke test'}])).toEqual([]);
  });
  it('creates real category filter links', () => {
    expect(new URL(categoryRoute(['a','b']), 'https://example.com').searchParams.get('category')).toBe('a,b');
  });
});

describe('editorial composition', () => {
  const item = (id: string, category: string, youtube = id) => ({...video(id, category), title: 'Title ' + id, youtube_id: youtube, channel_name: 'Creator'});
  it('excludes the billboard, duplicate YouTube IDs and unresolved metadata while mixing categories', () => {
    const hero = item('hero','cultura');
    const candidates = [hero, item('other-hero','musica','hero'), item('a','cultura'), item('b','cultura'), item('c','musica'), item('duplicate','musica','a'), item('d','design'), {...item('bad','design'), title:'bad'}];
    expect(selectEditorialVideos(candidates, hero).map(x => x.id)).toEqual(['a','c','d','b']);
  });
  it('handles sparse catalogs without inventing items', () => {
    expect(selectEditorialVideos([])).toEqual([]);
    expect(selectEditorialVideos([item('a','cultura')])).toHaveLength(1);
  });
});
