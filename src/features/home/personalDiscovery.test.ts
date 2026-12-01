import { describe,expect,it } from 'vitest';
import type { Favorite } from '@/entities/favorite/favorite.types';
import type { VideoWithCategory } from '@/entities/video/video.types';
import { favoriteCategoryIds,favoriteCreatorNames,personalPicks,favoriteTopicNames } from './personalDiscovery';
const fav = (id:string, category_id:string, channel_name:string) => ({video_id:id,video:{category_id,channel_name}} as Favorite);
const video = (id:string, channel_name:string, title=id) => ({id,channel_name,title,youtube_id:title==='placeholder'?'placeholder':id+'-youtube'} as VideoWithCategory);
describe('personal discovery',()=>{
 it('selects specific topics from distinct favorite videos, ignores legacy labels and deduplicates case',()=>{
  expect(favoriteTopicNames([['Brasil','MTV','mtv','monynha'],['MTV','humor','Quinta Categoria'],['Quinta Categoria','Brasil']])).toEqual(['MTV','Quinta Categoria']);
  expect(favoriteTopicNames([['curadoria','youtube'],['humor']])).toEqual(['humor']);
  expect(favoriteTopicNames([['curadoria','und']])).toEqual([]);
 });
 it('chooses preferred categories by actual favorites',()=>expect(favoriteCategoryIds([fav('a','m','A'),fav('b','m','A'),fav('c','c','B')])).toEqual(['m','c']));
 it('chooses actual named creators with case-insensitive deduplication and a bounded limit',()=>{
  expect(favoriteCreatorNames([fav('a','m','Creator'),fav('b','m','creator'),fav('c','m','Another'),fav('d','m','Unknown channel'),fav('e','m','Third')])).toEqual(['Creator','Another']);
 });
 it('excludes test fixtures and candidates without a source identifier',()=>{
  expect(personalPicks([],[[video('test','Tube O2 smoke test'),{...video('missing','A'),youtube_id:''},video('valid','A')]]).map(v=>v.id)).toEqual(['valid']);
  expect(favoriteCreatorNames([fav('t','m','Tube O2 smoke test'),fav('a','m','Actual creator')])).toEqual(['Actual creator']);
 });
 it('excludes duplicate YouTube IDs across recommendation pools',()=>{
  const a=video('a','A'),b={...video('b','B'),youtube_id:a.youtube_id};
  expect(personalPicks([],[[a],[b]]).map(v=>v.id)).toEqual(['a']);
 });
 it('prefers known channels, mixes categories and excludes favorites and placeholders',()=>{
  expect(personalPicks([fav('a','m','A')],[[video('a','A'),video('b','B'),video('c','A')],[video('x','X','placeholder'),video('d','X'),video('c','A')]]).map(v=>v.id)).toEqual(['c','b','d']);
 });
});
