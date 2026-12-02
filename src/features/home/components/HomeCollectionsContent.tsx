import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AutoCarousel } from '@/components/showcase/AutoCarousel';
import { CarouselItem } from '@/components/ui/carousel';
import { PlaylistCard } from '@/components/playlist/PlaylistCard';
import { usePlaylists } from '@/features/playlists/queries/usePlaylists';

export function HomeCollectionsPlaceholder() {
  const { t } = useTranslation();
  return <div role="status" aria-label={t('common.loading')} aria-busy="true">
    <div aria-hidden="true" className="flex gap-4 overflow-hidden">
      {Array.from({length:4},(_,i)=><div key={i} className="shrink-0 basis-[76%] sm:basis-[calc(50%-0.5rem)] md:basis-[calc(33.333%-0.667rem)] xl:basis-[calc(25%-0.75rem)] border border-border">
        <Skeleton className="aspect-video w-full" />
        <div className="space-y-2 p-3"><Skeleton className="h-4 w-4/5"/><Skeleton className="h-3 w-1/2"/><Skeleton className="h-3 w-1/3"/></div>
      </div>)}
    </div>
  </div>;
}

/** Mounted only near the collection rail, so the viewer-scoped query is not on the critical path. */
export function HomeCollectionsContent() {
  const { t } = useTranslation();
  const { data: collections = [], isLoading: collectionsLoading, isPending, isError: collectionsError, refetch: refetchCollections } = usePlaylists({ isPublic: true, onlyCollections: true, onlyWithVideos: true, limit: 8 });
  return <>{(collectionsLoading || isPending) ? <HomeCollectionsPlaceholder /> :
          collectionsError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm"><span>{t('playlists.loadingErrorDescription')}</span><Button variant="outline" size="sm" onClick={()=>void refetchCollections()}>{t('homeExhibition.playlists.retryCollections')}</Button></div> :
          collections.length ? <AutoCarousel title={t('homeExhibition.casual.collections')} itemCount={collections.length} intervalMs={6500}>{collections.map(playlist=><CarouselItem key={playlist.id} className="basis-[76%] sm:basis-1/2 md:basis-1/3 xl:basis-1/4"><div className="h-full [&>a]:h-full"><PlaylistCard playlist={playlist} compact /></div></CarouselItem>)}</AutoCarousel> :
          <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-card p-4"><p role="status" className="text-sm text-muted-foreground">{t('homeExhibition.editorial.emptyCollections')}</p><Button asChild variant="outline" size="sm"><Link to="/videos">{t('homeExhibition.casual.explore')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></Button></div>}</>;
}
