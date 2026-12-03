import { useCatalogOrigin } from '@/shared/hooks/useCatalogNavigation';
import { mediaCard } from '@/components/showcase/mediaCardStyles';
import { cn } from '@/lib/utils';
import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LazyImage } from '@/shared/components/LazyImage';
import { getReliableYouTubeThumbnailUrl, getYouTubeThumbnailSrcSet } from '@/shared/lib/youtube';
import { formatDuration } from '@/shared/lib/format';
import { readWatchHistory, removeWatchEntry } from '@/features/videos/watchHistory';
import { resumableFilms, type FilmEntry, type FilmKind } from '../filmCatalog';
import { playlistVideoRoute } from '../learningProgress';

export function TvFilmContinueWatching({scope,groups}:{scope:string;groups:ReadonlyMap<FilmKind,FilmEntry[]>}) {
  const {t}=useTranslation();
  const origin = useCatalogOrigin();
  const id=useId();
  const [history,setHistory]=useState(()=>readWatchHistory(scope));
  const entries=resumableFilms(groups,history);
  if (!entries.length) return null;
  return <section aria-labelledby={id} className="min-w-0 space-y-3">
    <h2 id={id} className="text-xl font-bold sm:text-2xl">{t('watchHistory.title')}</h2>
    <p className="text-xs text-zinc-300">{t('watchHistory.description')}</p>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map(({video,collection,position,duration})=><article key={video.id} className={cn("relative", mediaCard.surface, mediaCard.cinema)}>
        <Link to={playlistVideoRoute(video,collection.id,position)} state={origin} className={cn("group grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3 rounded-lg p-3 pr-12", mediaCard.linkFocus)}>
          <LazyImage src={getReliableYouTubeThumbnailUrl(video.thumbnail_url)} srcSet={getYouTubeThumbnailSrcSet(video.thumbnail_url)} sizes="88px" retryOriginalOnResponsiveError fallbackSrc="/placeholder.svg" fallbackClassName="aspect-video rounded" alt="" className="object-cover"/>
          <div className="min-w-0 space-y-2">
            <h3 className="line-clamp-2 break-words text-sm font-bold group-hover:underline">{video.title}</h3>
            <progress value={position} max={duration} aria-label={t('watchHistory.progress')} className="block h-1.5 w-full accent-primary"/>
            <p className="text-xs text-zinc-300">{t('watchHistory.resume',{time:formatDuration(position)})}</p>
          </div>
        </Link>
        <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-11 w-11 text-white hover:bg-white/15 hover:text-white" aria-label={t('watchHistory.remove')+': '+video.title}
          onClick={()=>{removeWatchEntry(scope,video.id);setHistory(readWatchHistory(scope));}}><X className="h-4 w-4" aria-hidden="true"/></Button>
      </article>)}
    </div>
  </section>;
}
