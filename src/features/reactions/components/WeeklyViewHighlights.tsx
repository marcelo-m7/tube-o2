import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { LazyImage } from '@/shared/components/LazyImage';
import { getVideoRoute } from '@/entities/video/video.routes';
import { useWeeklyViewHighlights } from '../queries/useVideoReactions';
import { PopularFallback } from './PopularFallback';

export function WeeklyViewHighlights() {
  const { t,i18n } = useTranslation();
  const query = useWeeklyViewHighlights();
  if (query.isLoading) return <Skeleton className="h-24 w-full" />;
  if (query.isError || !query.data?.length) return <PopularFallback />;
  return <section className="space-y-3" aria-label={t('videos.communityPicks.weeklyViewsTitle')}>
    <h3 className="text-lg font-semibold">{t('videos.communityPicks.weeklyViewsTitle')}</h3>
    <p className="text-sm text-muted-foreground">{t('videos.communityPicks.weeklyViewsDescription')}</p>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {query.data.map(({video,total}) => <Link key={video.id} to={getVideoRoute(video)} className="group block border border-border bg-card hover:border-primary focus-visible:ring-2 focus-visible:ring-ring">
        <div className="aspect-video overflow-hidden"><LazyImage src={video.thumbnail_url} fallbackSrc="/placeholder.png" alt="" className="motion-safe:transition-transform motion-safe:group-hover:scale-[1.03]" /></div>
        <div className="p-3 space-y-2"><h4 className="font-semibold line-clamp-2 group-hover:underline">{video.title}</h4>
          <p className="text-sm text-muted-foreground truncate">{video.channel_name}</p>
          <span className="inline-flex items-center gap-2 text-sm"><Eye className="h-4 w-4" aria-hidden="true" />{t('videos.communityPicks.weeklyViewsCount',{count:total,formatted:total.toLocaleString(i18n.resolvedLanguage)})}</span>
        </div>
      </Link>)}
    </div>
  </section>;
}
