import { CatalogState } from '@/components/showcase/CatalogState';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, Shuffle, Play, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { getYouTubeThumbnailSrcSet } from '@/shared/lib/youtube';
import { LazyImage } from '@/shared/components/LazyImage';
import { VideoDurationBadge } from '@/components/video/VideoDurationBadge';
import type { PlaylistVideo } from '@/entities/playlist/playlist.types';
import { formatDuration } from '@/shared/lib/format';
import type { collectionResumeEntries } from '../collectionBrowse';
import { playlistVideoRoute } from '../learningProgress';
import { browseCollection, chooseCollectionVideo, type CollectionSort } from '../collectionBrowse';

export function CollectionBrowser({playlistId,videos,resumeEntries=[]}:{playlistId:string;videos:PlaylistVideo[];resumeEntries?: ReturnType<typeof collectionResumeEntries>}) {
  const {t}=useTranslation();
  const navigate=useNavigate();
  const [query,setQuery]=useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const clearSearch = () => {setQuery(''); searchInput.current?.focus();};
  const [sort,setSort]=useState<CollectionSort>('original');
  const items=useMemo(()=>browseCollection(videos,query,sort),[videos,query,sort]);
  const first=items[0]?.video;
  const resumeById = new Map(resumeEntries.map(entry => [entry.video.id, entry]));
  return <section className="space-y-4" aria-label={t('playlistDetails.browseVideos')}>
    <div className="flex flex-wrap gap-2">
      {first && <Button asChild><Link to={playlistVideoRoute(first,playlistId)}><Play className="mr-2 h-4 w-4" aria-hidden="true"/>{t('playlistDetails.watchCollection')}</Link></Button>}
      <Button variant="outline" disabled={!items.length} onClick={()=>{const item=chooseCollectionVideo(items);if(item?.video)navigate(playlistVideoRoute(item.video,playlistId));}}><Shuffle className="mr-2 h-4 w-4" aria-hidden="true"/>{t('playlistDetails.collectionShuffle')}</Button>
    </div>
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
      <div className="relative"><Search aria-hidden="true" className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input ref={searchInput} className="pl-9 pr-10" type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label={t('playlistDetails.searchCollection')} placeholder={t('playlistDetails.searchCollection')}/>{query&&<Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-10 w-10" aria-label={t('common.clear')} onClick={clearSearch}><X className="h-4 w-4" aria-hidden="true"/></Button>}</div>
      <Select value={sort} onValueChange={(value:CollectionSort)=>setSort(value)}><SelectTrigger aria-label={t('playlistDetails.sortOriginal')}><SelectValue/></SelectTrigger><SelectContent>{(['original','short','long','title'] as const).map((value,i)=><SelectItem key={value} value={value}>{t('playlistDetails.'+['sortOriginal','sortShort','sortLong','sortTitle'][i])}</SelectItem>)}</SelectContent></Select>
    </div>
    <p role="status" className="text-sm text-muted-foreground">{t('playlistDetails.collectionResults',{count:items.length})}</p>
    {items.length===0 ? <CatalogState kind={query.trim()?'filtered':'empty'} title={t(query.trim()?'playlistDetails.collectionNoMatches':'playlistDetails.emptyCollection')}
      action={query.trim()?<Button variant="outline" onClick={clearSearch}>{t('common.clear')}</Button>:undefined} /> :
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{items.map(item=>item.video&&<Link key={item.video_id} to={playlistVideoRoute(item.video,playlistId,resumeById.get(item.video_id)?.position)} className="group min-w-0 border border-border bg-card hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
        <div className="relative aspect-video"><LazyImage src={item.video.thumbnail_url||'/placeholder.svg'} srcSet={getYouTubeThumbnailSrcSet(item.video.thumbnail_url)} sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw" retryOriginalOnResponsiveError alt="" fallbackSrc="/placeholder.svg"/><VideoDurationBadge durationSeconds={item.video.duration_seconds}/></div>
        <div className="p-2.5 sm:p-3"><h3 className="font-semibold text-sm sm:text-base line-clamp-2 break-words group-hover:underline">{item.video.title}</h3><p className="text-xs text-muted-foreground truncate mt-1">{item.video.channel_name}</p>{resumeById.has(item.video_id) && <div className="mt-2 space-y-1"><progress value={resumeById.get(item.video_id)!.position} max={resumeById.get(item.video_id)!.duration} aria-label={t('watchHistory.progress')} className="block h-1.5 w-full accent-primary"/><p className="text-xs text-muted-foreground">{t('watchHistory.resume',{time:formatDuration(resumeById.get(item.video_id)!.position)})}</p></div>}</div>
      </Link>)}</div>}
  </section>;
}
