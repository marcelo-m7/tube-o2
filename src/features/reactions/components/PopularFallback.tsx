import { useTranslation } from 'react-i18next';
import { VideoCard } from '@/components/video/VideoCard';
import { Skeleton } from '@/components/ui/skeleton';
import { useVideos } from '@/features/videos/queries/useVideos';
import { popularFallback } from '../popularFallback';

export function PopularFallback() {
  const {t} = useTranslation();
  const query = useVideos({sortBy:'mostViewed',limit:12,projection:'card',includeEnrichment:false});
  const videos = popularFallback(query.data ?? []);
  if (query.isLoading) return <Skeleton className="h-24 w-full" />;
  if (query.isError || !videos.length) return null;
  return <section className="space-y-3" aria-label={t('videos.communityPicks.popularFallbackTitle')}>
    <h3 className="text-lg font-semibold">{t('videos.communityPicks.popularFallbackTitle')}</h3>
    <p className="text-sm text-muted-foreground">{t('videos.communityPicks.popularFallbackDescription')}</p>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{videos.map(video=><VideoCard key={video.id} video={video} showDetails={false}/>)}</div>
  </section>;
}
