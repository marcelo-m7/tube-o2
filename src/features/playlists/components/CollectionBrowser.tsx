import { useCatalogOrigin } from '@/shared/hooks/useCatalogNavigation';
import { CatalogState } from '@/components/showcase/CatalogState';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shuffle, Play, X, LayoutGrid, List } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CatalogFilterPanel, CatalogSearchField } from '@/components/showcase/CatalogFilters';
import { mediaCard } from '@/components/showcase/mediaCardStyles';
import { cn } from '@/lib/utils';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { getYouTubeThumbnailSrcSet } from '@/shared/lib/youtube';
import { LazyImage } from '@/shared/components/LazyImage';
import { VideoDurationBadge } from '@/components/video/VideoDurationBadge';
import type { PlaylistVideo } from '@/entities/playlist/playlist.types';
import { formatDuration } from '@/shared/lib/format';
import type { collectionResumeEntries } from '../collectionBrowse';
import { playlistVideoRoute } from '../learningProgress';
import { browseCollection, chooseCollectionVideo, type CollectionSort } from '../collectionBrowse';

const COLLECTION_PAGE_SIZE = 24;

export function CollectionBrowser({playlistId,videos,resumeEntries=[]}:{playlistId:string;videos:PlaylistVideo[];resumeEntries?: ReturnType<typeof collectionResumeEntries>}) {
  const {t}=useTranslation();
  const navigate=useNavigate();
  const origin = useCatalogOrigin();
  const [query,setQuery]=useState('');
  const [visibleCount,setVisibleCount]=useState(COLLECTION_PAGE_SIZE);
  const updateQuery = (value:string) => {setQuery(value); setVisibleCount(COLLECTION_PAGE_SIZE);};
  const searchInput = useRef<HTMLInputElement>(null);
  const clearSearch = () => {updateQuery(''); searchInput.current?.focus();};
  const [layout,setLayout]=useState<'grid'|'list'>('grid');
  const [sort,setSort]=useState<CollectionSort>('original');
  const items=useMemo(()=>browseCollection(videos,query,sort),[videos,query,sort]);
  const visibleItems = items.slice(0,visibleCount);
  const first=items[0]?.video;
  const resumeById = new Map(resumeEntries.map(entry => [entry.video.id, entry]));
  return <section className="space-y-4" aria-label={t('playlistDetails.browseVideos')}>
    <div className="flex flex-wrap gap-2 [&_button]:min-h-11 [&_a]:min-h-11">
      {first && <Button asChild><Link to={playlistVideoRoute(first,playlistId,resumeById.get(first.id)?.position)} state={origin}><Play className="mr-2 h-4 w-4" aria-hidden="true"/>{t('playlistDetails.watchCollection')}</Link></Button>}
      <Button variant="outline" disabled={!items.length} onClick={()=>{const item=chooseCollectionVideo(items);if(item?.video)navigate(playlistVideoRoute(item.video,playlistId), {state:origin});}}><Shuffle className="mr-2 h-4 w-4" aria-hidden="true"/>{t('playlistDetails.collectionShuffle')}</Button>
    </div>
    <CatalogFilterPanel className="mb-0 space-y-3">
      <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <div className="flex min-w-0 items-center gap-2"><CatalogSearchField ref={searchInput} value={query} onChange={e=>updateQuery(e.target.value)} aria-label={t('playlistDetails.searchCollection')} placeholder={t('playlistDetails.searchCollection')}/>{query&&<Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={t('common.clear')} onClick={clearSearch}><X className="h-4 w-4" aria-hidden="true"/></Button>}</div>
        <Select value={sort} onValueChange={(value:CollectionSort)=>{setSort(value);setVisibleCount(COLLECTION_PAGE_SIZE);}}><SelectTrigger className="h-11 min-w-0" aria-label={t('videos.sort.label')}><SelectValue/></SelectTrigger><SelectContent>{(['original','short','long','title'] as const).map((value,i)=><SelectItem key={value} value={value}>{t('playlistDetails.'+['sortOriginal','sortShort','sortLong','sortTitle'][i])}</SelectItem>)}</SelectContent></Select>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-muted-foreground">{t('playlistDetails.collectionResults',{count:items.length})}</p>
        <div className="flex gap-1">
          <Button type="button" variant={layout==='grid'?'secondary':'ghost'} size="icon" aria-label={t('playlistDetails.gridView')} aria-pressed={layout==='grid'} onClick={()=>setLayout('grid')}><LayoutGrid className="h-4 w-4" aria-hidden="true"/></Button>
          <Button type="button" variant={layout==='list'?'secondary':'ghost'} size="icon" aria-label={t('playlistDetails.listView')} aria-pressed={layout==='list'} onClick={()=>setLayout('list')}><List className="h-4 w-4" aria-hidden="true"/></Button>
        </div>
      </div>
    </CatalogFilterPanel>
    {items.length===0 ? <CatalogState kind={query.trim()?'filtered':'empty'} title={t(query.trim()?'playlistDetails.collectionNoMatches':'playlistDetails.emptyCollection')}
      action={query.trim()?<Button variant="outline" onClick={clearSearch}>{t('common.clear')}</Button>:undefined} /> :
      <><div className={cn("grid min-w-0 gap-3", layout==="grid" ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-4" : "grid-cols-1 lg:grid-cols-2")}>{visibleItems.map(item=>item.video&&<Link key={item.video_id} to={playlistVideoRoute(item.video,playlistId,resumeById.get(item.video_id)?.position)} state={origin} className={cn("group", mediaCard.surface, mediaCard.standard, mediaCard.linkFocus, layout==="list" && "grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-3 p-2 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]")}>
        <div className={cn(mediaCard.thumbnail,layout==="list" && "rounded-md")}><LazyImage src={item.video.thumbnail_url||'/placeholder.svg'} srcSet={getYouTubeThumbnailSrcSet(item.video.thumbnail_url)} sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw" retryOriginalOnResponsiveError alt="" fallbackSrc="/placeholder.svg" className={mediaCard.artworkMotion}/><VideoDurationBadge durationSeconds={item.video.duration_seconds}/></div>
        <div className={cn("min-w-0",layout==="grid" ? "p-2.5 sm:p-3" : "py-1 pr-1")}><h3 className={cn(mediaCard.title,"text-sm sm:text-base line-clamp-2 group-hover:underline")}>{item.video.title}</h3><p className="text-xs text-muted-foreground truncate mt-1">{item.video.channel_name?.trim() || t("labels.unknownChannel")}</p>{resumeById.has(item.video_id) && <div className="mt-2 space-y-1"><progress value={resumeById.get(item.video_id)!.position} max={resumeById.get(item.video_id)!.duration} aria-label={t('watchHistory.progress')} className="block h-1.5 w-full accent-primary"/><p className="text-xs text-muted-foreground">{t('watchHistory.resume',{time:formatDuration(resumeById.get(item.video_id)!.position)})}</p></div>}</div>
      </Link>)}</div>
      {items.length > COLLECTION_PAGE_SIZE && <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <p aria-live="polite" className="text-sm tabular-nums text-muted-foreground">{visibleItems.length} / {items.length}</p>
        <Button type="button" variant="outline" className="min-h-11" disabled={visibleItems.length >= items.length} onClick={()=>setVisibleCount(previous=>previous+COLLECTION_PAGE_SIZE)}>{t('videos.loadMore')}</Button>
      </div>}
      </>}
  </section>;
}
