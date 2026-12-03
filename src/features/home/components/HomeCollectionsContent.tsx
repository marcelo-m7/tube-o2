import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CatalogState } from '@/components/showcase/CatalogState';
import { AutoCarousel } from '@/components/showcase/AutoCarousel';
import { CarouselItem } from '@/components/ui/carousel';
import { PlaylistCard } from '@/components/playlist/PlaylistCard';
import { usePlaylists } from '@/features/playlists/queries/usePlaylists';

export function HomeCollectionsPlaceholder() {
  const { t } = useTranslation();
  return <div role="status" aria-label={t('common.loading')} aria-busy="true">
    <div aria-hidden="true" className="flex gap-4 overflow-hidden">
      {Array.from({length:4},(_,i)=><div key={i} className="shrink-0 basis-[76%] sm:basis-[calc(50%-0.5rem)] md:basis-[calc(33.333%-0.667rem)] xl:basis-[calc(25%-0.75rem)] overflow-hidden rounded-lg border border-border/60">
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
          collectionsError ? <CatalogState kind="error" title={t('playlists.loadingErrorTitle')} description={t('playlists.loadingErrorDescription')} action={<Button variant="outline" onClick={()=>void refetchCollections()}>{t('homeExhibition.playlists.retryCollections')}</Button>} /> :
          collections.length ? <AutoCarousel title={t('homeExhibition.casual.collections')} itemCount={collections.length} intervalMs={6500}>{collections.map(playlist=><CarouselItem key={playlist.id} className="basis-[76%] sm:basis-1/2 md:basis-1/3 xl:basis-1/4"><div className="h-full [&>a]:h-full"><PlaylistCard playlist={playlist} compact /></div></CarouselItem>)}</AutoCarousel> :
          <CatalogState kind="empty" title={t('homeExhibition.editorial.emptyCollections')} action={<Button asChild variant="outline"><Link to="/videos">{t('homeExhibition.casual.explore')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></Button>} />}</>;
}
