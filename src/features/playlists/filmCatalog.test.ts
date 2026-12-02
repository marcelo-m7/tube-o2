import { describe, expect, it } from 'vitest';
import type { PlaylistVideo } from '@/entities/playlist/playlist.types';
import { groupFilmEntries, filmShelfLimit, selectFeaturedFilm, type FilmCollection } from './filmCatalog';

const collection=(id:string,name:string,kind='feature_film_collection'): FilmCollection=>({id,name,description:null,metadata:{section:'tv-tube',format:'cinema',collection_kind:kind},is_public:true,is_ordered:false,course_code:null,unit_code:null});
const row=(playlist_id:string,id:string,title:string,youtube_id=id): Pick<PlaylistVideo,'playlist_id'|'video'>=>({playlist_id,video:{id,title,youtube_id,slug:null,thumbnail_url:null,channel_name:null,duration_seconds:null}});
describe('film shelves',()=>{
  const feature=collection('a','Café classics');
  const short=collection('b','Short archive','short_film_collection');
  it('groups actual formats and deduplicates titles and source IDs without removing unique films',()=>{
    const result=groupFilmEntries([feature,short],[row('a','1','First','source1'),row('a','2','Second'),row('b','1','First','source1'),row('b','3','Duplicate source','source1'),row('b','4','Short')]);
    expect(result.count).toBe(3);
    expect(result.groups.get('features')?.map(x=>x.video.id)).toEqual(['1','2']);
    expect(result.groups.get('shorts')?.map(x=>x.video.id)).toEqual(['4']);
  });
  it('matches accent-insensitive titles or alternate collection names before deduplication',()=>{
    const rows=[row('a','1','First'),row('b','1','First')];
    expect(groupFilmEntries([feature,short],rows,'cafe').groups.get('features')?.length).toBe(1);
    expect(groupFilmEntries([feature,short],rows,'short archive').groups.get('shorts')?.[0].collection.id).toBe('b');
  });
  it('keeps the complete catalog available beyond the shelf preview and excludes nonpublic/nonfilm items',()=>{
    const privateCollection={...feature,id:'private',is_public:false};
    const series={...feature,id:'show',metadata:{section:'tv-tube'}};
    const rows=Array.from({length:filmShelfLimit+5},(_,i)=>row('a',String(i),'Film '+i));
    const result=groupFilmEntries([feature,privateCollection,series],[...rows,row('private','x','Private'),row('show','y','Show')]);
    expect(result.count).toBe(filmShelfLimit+5);
  });
});

it('selects a stable editorial highlight with real artwork and omits tiny catalogs',()=>{
  const feature=collection('a','Cinema');
  const short=collection('b','Shorts','short_film_collection');
  const a=row('a','1','First');
  const b=row('a','2','Second');
  const c=row('b','3','Third');
  const illustrated={...b,video:{...b.video!,thumbnail_url:'https://example.com/film.jpg'}};
  expect(selectFeaturedFilm(groupFilmEntries([feature],[a,b]).groups)).toBeUndefined();
  expect(selectFeaturedFilm(groupFilmEntries([feature,short],[a,illustrated,c]).groups)?.video.id).toBe('2');
});
