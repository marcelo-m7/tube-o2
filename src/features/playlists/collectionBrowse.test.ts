import { describe, expect, it } from 'vitest';
import type { PlaylistVideo } from '@/entities/playlist/playlist.types';
import { browseCollection, chooseCollectionVideo, collectionResumeEntries } from './collectionBrowse';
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

describe('TV collection playback continuity', () => {
  const a = {...item('a','Episode A',180), video: {...item('a','Episode A',180).video!, youtube_id:'source-a'}};
  const b = {...item('b','Episode B',200), video: {...item('b','Episode B',200).video!, youtube_id:'source-b'}};
  const entry = (id: string, youtubeId: string, position: number, updatedAt: number) => ({id, youtubeId, title:id, position, duration:200, updatedAt});
  it('resumes the latest unfinished video that still belongs to the collection', () => {
    expect(collectionResumeEntries([a,b], [entry('a','source-a',40,1),entry('b','source-b',80,2),entry('removed','source-x',50,3)]).map(x=>[x.video.id,x.position])).toEqual([['b',80],['a',40]]);
  });
  it('does not resume watched items, changed sources, unavailable videos or invalid positions', () => {
    const progress = [{video_id:'a',watched:true}] as import('@/entities/playlist/playlist.types').PlaylistProgress[];
    expect(collectionResumeEntries([a,b], [entry('a','source-a',40,1),entry('b','old-source',80,2),entry('b','source-b',200,3)],progress)).toEqual([]);
  });
});
