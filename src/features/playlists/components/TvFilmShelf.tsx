import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { AutoCarousel } from '@/components/showcase/AutoCarousel';
import { CarouselItem } from '@/components/ui/carousel';
import { VideoDurationBadge } from '@/components/video/VideoDurationBadge';
import { LazyImage } from '@/shared/components/LazyImage';
import { getYouTubeThumbnailSrcSet } from '@/shared/lib/youtube';
import { playlistVideoRoute } from '../learningProgress';
import { filmShelfLimit, type FilmEntry, type FilmKind } from '../filmCatalog';

function FilmCard({entry,rail=false}:{entry:FilmEntry;rail?:boolean}) {
  const {video,collection}=entry;
  return <Link to={playlistVideoRoute(video,collection.id)} aria-label={video.title}
    className="group flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-white/15 bg-zinc-900 hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary">
    <div className="relative aspect-video overflow-hidden bg-zinc-800">
      <LazyImage src={video.thumbnail_url || '/placeholder.svg'} srcSet={getYouTubeThumbnailSrcSet(video.thumbnail_url)}
        sizes={rail ? '(min-width: 1280px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 78vw' : '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw'} alt=""
        retryOriginalOnResponsiveError fallbackSrc="/placeholder.svg" className="motion-safe:transition-transform motion-safe:group-hover:scale-105"/>
      <VideoDurationBadge durationSeconds={video.duration_seconds}/>
    </div>
    <div className="space-y-1 p-2.5 sm:p-3">
      <h3 className="line-clamp-3 break-words text-sm font-bold normal-case tracking-normal sm:text-base">{video.title}</h3>
      <p className="line-clamp-2 break-words text-xs text-zinc-300">{collection.name}</p>
    </div>
  </Link>;
}

export function TvFilmShelf({kind,entries,searching}:{kind:FilmKind;entries:FilmEntry[];searching:boolean}) {
  const {t}=useTranslation();
  const id=useId();
  const [expanded,setExpanded]=useState(false);
  const grid=searching || expanded || entries.length===1;
  const preview=entries.slice(0,filmShelfLimit);
  const title=t('tvTube.'+kind);
  return <section aria-labelledby={id+'-heading'} className="min-w-0 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <h2 id={id+'-heading'} className="break-words text-xl font-bold sm:text-2xl">{title}</h2>
        <p className="text-xs text-zinc-300">{t('tvTube.filmCount',{count:entries.length})}</p>
      </div>
      {!searching && entries.length>1 && <Button type="button" variant="outline" aria-expanded={expanded} aria-controls={id+'-items'}
        className="min-h-11 border-white/20 bg-zinc-900 text-white hover:bg-white hover:text-black" onClick={()=>setExpanded(value=>!value)}>
        {t(expanded?'tvTube.showFilmShelf':'tvTube.showAllFilms')}
      </Button>}
    </div>
    <div id={id+'-items'} className="min-w-0">
      {grid ? <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {entries.map(entry=><FilmCard key={entry.video.id} entry={entry}/>)}
      </div> : <AutoCarousel title={title+' — '+t('tvTube.films')} itemCount={preview.length} intervalMs={7000} dark>
        {preview.map(entry=><CarouselItem key={entry.video.id} className="basis-[78%] sm:basis-1/2 md:basis-1/3 xl:basis-1/4"><FilmCard entry={entry} rail/></CarouselItem>)}
      </AutoCarousel>}
    </div>
  </section>;
}
