import { ArrowRight, Clock, Film, Tv, Library } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/showcase/SectionHeader';
import { VideoShowcaseCard } from '@/components/showcase/VideoShowcaseCard';
import type { HomeHeroVideo } from '@/entities/home/home.types';
import { tvFilmsRoute } from '@/entities/playlist/tvTube';
import { videoDurations } from '@/entities/video/videoDuration';

const destinations = [
  { path: tvFilmsRoute, label: 'tvTube.films', icon: Film },
  { path: '/tv-tube?genre=nostalgia', label: 'tvTube.nostalgiaShelf', icon: Tv },
  { path: '/playlists?type=collection', label: 'homeExhibition.playlists.browseCollections', icon: Library },
] as const;

export function HomeDiscoveryNavigator() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="home-time-budget" data-lab-region="home-time-budget" className="border-b border-border/15 bg-card py-4 sm:py-5">
      <div className="container min-w-0 space-y-4">
        <nav aria-label={t('homeExhibition.casual.categories')}>
          <div className="grid min-w-0 grid-cols-3 gap-2 sm:gap-3">
            {destinations.map(({ path, label, icon: Icon }) => (
              <Link key={path} to={path} className="group flex min-h-20 min-w-0 flex-col items-center justify-center gap-2 rounded-lg border border-border/60 bg-background px-2 py-3 text-center transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:text-left">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <span className="min-w-0 break-words text-xs font-semibold normal-case tracking-normal sm:text-sm">{t(label)}</span>
                <ArrowRight className="ml-auto hidden h-4 w-4 shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 sm:block" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </nav>
        <h2 id="home-time-budget" className="flex items-center gap-2 text-sm font-bold normal-case tracking-normal">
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
          <VideoShowcaseCard video={lead} variant="tile" showSummary className="h-full overflow-hidden rounded-lg border border-border/30 [&_h3]:text-lg sm:[&_h3]:text-2xl" />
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
