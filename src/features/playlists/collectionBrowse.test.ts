import { describe, expect, it } from 'vitest';
import type { PlaylistVideo } from '@/entities/playlist/playlist.types';
import { browseCollection, chooseCollectionVideo } from './collectionBrowse';
const item = (id:string,title:string,duration:number,channel='MTV')=>({video_id:id,video:{id,title,duration_seconds:duration,channel_name:channel}} as PlaylistVideo);
describe('casual collection browser',()=>{
  const a=item('a','Comédia MTV',180),b=item('b','Quinta Categoria',0),c=item('c','Maratona',3600,'Multishow');
  it('matches accent-insensitive title and channel tokens and excludes unavailable or duplicate entries',()=>{
    expect(browseCollection([a,a,b,c,{video_id:'hidden',video:null} as PlaylistVideo],'comedia mtv','original').map(x=>x.video_id)).toEqual(['a']);
  });
  it('sorts a copy without putting unknown durations first',()=>{
    const source=[b,c,a];
    expect(browseCollection(source,'','short').map(x=>x.video_id)).toEqual(['a','c','b']);
    expect(browseCollection(source,'','long').map(x=>x.video_id)).toEqual(['c','a','b']);
    expect(source.map(x=>x.video_id)).toEqual(['b','c','a']);
  });
  it('uses the filtered pool and handles empty collections',()=>{
    expect(chooseCollectionVideo([a,b],'a',()=>0)?.video_id).toBe('b');
    expect(chooseCollectionVideo([],undefined,()=>0)).toBeUndefined();
  });
});
