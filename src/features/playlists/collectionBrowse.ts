import type { PlaylistVideo } from '@/entities/playlist/playlist.types';

export type CollectionSort = 'original' | 'short' | 'long' | 'title';
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function browseCollection(videos: PlaylistVideo[], query: string, sort: CollectionSort) {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  const items = [...new Map(videos.filter(item=>!!item.video).map(item=>[item.video_id,item])).values()]
    .filter(item=> {
      const haystack = normalize([item.video?.title, item.video?.channel_name].filter(Boolean).join(' '));
      return tokens.every(token=>haystack.includes(token));
    });
  const duration = (item: PlaylistVideo) => item.video?.duration_seconds ?? 0;
  if(sort==='title') items.sort((a,b)=>(a.video?.title??'').localeCompare(b.video?.title??''));
  if(sort==='short'||sort==='long') items.sort((a,b)=>{
    const x=duration(a),y=duration(b);
    if(x<=0||y<=0) return x>0?-1:y>0?1:0;
    return sort==='short'?x-y:y-x;
  });
  return items;
}

export function chooseCollectionVideo(items: PlaylistVideo[], previous?: string, random = Math.random) {
  const available = items.filter(item=>!!item.video);
  const alternatives = available.filter(item=>item.video_id!==previous);
  const pool = alternatives.length ? alternatives : available;
  return pool.length ? pool[Math.min(pool.length-1,Math.floor(random()*pool.length))] : undefined;
}
