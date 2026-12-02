import { describe, expect, it } from 'vitest';
import type { Playlist, PlaylistVideo } from '@/entities/playlist/playlist.types';
import { groupFilmEntries, filmShelfLimit } from './filmCatalog';

const collection=(id:string,name:string,kind='feature_film_collection')=>({id,name,metadata:{section:'tv-tube',format:'cinema',collection_kind:kind},is_public:true,is_ordered:false,course_code:null,unit_code:null} as Playlist);
const row=(playlist_id:string,id:string,title:string,youtube_id=id)=>({playlist_id,video:{id,title,youtube_id}} as PlaylistVideo);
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
