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
  expect(personalPicks([fav('a','m','A')],[[video('a','A'),video('b','B'),video('c','A')],[video('x','X','placeholder'),video('d','X'),video('c','A')]]).map(v=>v.id)).toEqual(['c','d','b']);
 });
});

describe('diverse creator discovery', () => {
  it('uses a fresh creator before repeating a previously picked one', () => {
    const favorites = [fav('favorite','m','A')];
    expect(personalPicks(favorites, [[video('a1','A'),video('a2','A'),video('b','B'),video('c','C')]], 4).map(v=>v.id)).toEqual(['a1','b','c','a2']);
  });
  it('offers only real, unfamiliar creators in discovery mode, regardless of case', () => {
    const favorites = [fav('favorite','m','A')];
    expect(personalPicks(favorites, [[video('known',' a '), video('unknown','Unknown channel'), video('new','B')]], 6, 'discover').map(v=>v.id)).toEqual(['new']);
    expect(personalPicks(favorites, [[video('known',' a '), video('new','B')]], 6, 'creators').map(v=>v.id)).toEqual(['known']);
  });
  it('fills available slots even when one creator dominates the catalog', () => {
    expect(personalPicks([], [[video('a1','A'), video('a2','A'), video('a3','A')]], 2).map(v=>v.id)).toEqual(['a1','a2']);
  });
  it('does not allow duplicate or already-saved video identifiers to consume a turn', () => {
    const favorite = {...fav('saved','m','A'),video:{...fav('saved','m','A').video!,youtube_id:'saved-youtube'}};
    const duplicate = {...video('other','A'),youtube_id:'saved-youtube'};
    expect(personalPicks([favorite as Favorite], [[duplicate,video('b','B')],[video('c','C')]], 2).map(v=>v.id)).toEqual(['b','c']);
  });
});
