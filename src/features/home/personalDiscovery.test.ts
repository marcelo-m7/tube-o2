import { describe,expect,it } from 'vitest';
import type { Favorite } from '@/entities/favorite/favorite.types';
import type { VideoWithCategory } from '@/entities/video/video.types';
import { favoriteCategoryIds,personalPicks } from './personalDiscovery';
const fav = (id:string, category_id:string, channel_name:string) => ({video_id:id,video:{category_id,channel_name}} as Favorite);
const video = (id:string, channel_name:string, title=id) => ({id,channel_name,title,youtube_id:'placeholder'} as VideoWithCategory);
describe('personal discovery',()=>{
 it('chooses preferred categories by actual favorites',()=>expect(favoriteCategoryIds([fav('a','m','A'),fav('b','m','A'),fav('c','c','B')])).toEqual(['m','c']));
 it('prefers known channels, mixes categories and excludes favorites and placeholders',()=>{
  expect(personalPicks([fav('a','m','A')],[[video('a','A'),video('b','B'),video('c','A')],[video('x','X','placeholder'),video('d','X'),video('c','A')]]).map(v=>v.id)).toEqual(['c','b','d']);
 });
});
