import { ArrowRight, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/showcase/SectionHeader';
import { VideoShowcaseCard } from '@/components/showcase/VideoShowcaseCard';
import type { HomeHeroVideo } from '@/entities/home/home.types';
import { videoDurations } from '@/entities/video/videoDuration';

export function HomeTimeBudget() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="home-time-budget" data-lab-region="home-time-budget" className="border-b border-border/15 bg-card py-4">
      <div className="container min-w-0">
        <h2 id="home-time-budget" className="mb-3 flex items-center gap-2 text-sm font-bold">
          <Clock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {t('videos.duration.label')}
        </h2>
        <div className="flex min-w-0 flex-wrap gap-2">
          {videoDurations.map(duration => (
            <Button key={duration} asChild variant="outline" size="sm" className="min-h-11 rounded-md normal-case tracking-normal">
              <Link to={'/videos?duration=' + duration}>{t('videos.duration.' + duration)}</Link>
            </Button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomeEditorialDiscovery({ videos }: { videos: HomeHeroVideo[] }) {
  const { t } = useTranslation();
  const [lead, ...supporting] = videos;
  if (!lead) return null;
  return (
    <section aria-labelledby="home-editorial-title" data-lab-region="home-editorial" className="border-b border-border/15 py-6 md:py-8">
      <div className="container min-w-0">
        <SectionHeader compact id="home-editorial-title" title={t('homeExhibition.casual.discover')}
          description={t('homeExhibition.casual.discoverDescription')}
          action={<Button asChild variant="outline"><Link to="/videos">{t('homeExhibition.casual.explore')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></Button>} />
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <VideoShowcaseCard video={lead} variant="tile" className="overflow-hidden rounded-lg border border-border/20 [&_h3]:text-lg sm:[&_h3]:text-2xl" />
          <div className="flex min-w-0 flex-col gap-3">
            {supporting.map(video => (
              <VideoShowcaseCard key={video.id} video={video} variant="row" compact className="rounded-lg border border-border/20" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
