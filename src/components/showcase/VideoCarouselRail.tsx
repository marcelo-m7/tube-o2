import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CarouselItem } from '@/components/ui/carousel';
import { AutoCarousel } from './AutoCarousel';
import type { HomeHeroVideo } from '@/entities/home/home.types';
import { cn } from '@/lib/utils';
import { SectionHeader } from './SectionHeader';
import { VideoShowcaseCard } from './VideoShowcaseCard';

interface VideoCarouselRailProps {
  title: string;
  description: string;
  videos: HomeHeroVideo[];
  isLoading?: boolean;
  emptyMessage: string;
  actionLabel: string;
  onAction: () => void;
  variant?: 'light' | 'dark';
  intervalMs?: number;
}

export function VideoCarouselRail({
  title,
  description,
  videos,
  isLoading = false,
  emptyMessage,
  actionLabel,
  onAction,
  variant = 'light',
  intervalMs = 4500,
}: VideoCarouselRailProps) {
  const isDark = variant === 'dark';

  const heading = (
    <SectionHeader
      compact
      className={cn("mb-0 gap-2", isDark && "[&_p]:text-secondary-foreground/80")}
      title={title}
      description={description}
      action={
        <Button
          variant="outline"
          className={cn(
            isDark && 'border-border bg-background text-foreground hover:bg-primary hover:text-primary-foreground',
          )}
          onClick={onAction}
        >
          {actionLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      }
    />
  );

  return (
    <section className={cn('overflow-x-clip border-b border-border/15 py-6 md:py-8', isDark ? 'bg-secondary text-secondary-foreground' : 'bg-background text-foreground')}>
      <div className="container">
        {(isLoading || !videos.length) && <div className="mb-4">{heading}</div>}
        {isLoading ? (
          <CatalogLoading variant="rail" />
        ) : videos.length ? (
          <AutoCarousel title={title} itemCount={videos.length} dark={isDark} intervalMs={intervalMs} heading={heading}>
              {videos.map((video) => (
                <CarouselItem key={video.id} className="basis-[78%] sm:basis-1/2 lg:basis-1/3 2xl:basis-1/4">
                  <VideoShowcaseCard
                    video={video}
                    variant="tile"
                    compact
                    className={cn(
                      'h-full overflow-hidden rounded-lg border border-border/15',
                      isDark && 'border-border bg-card text-card-foreground hover:border-primary [&_p]:text-card-foreground/80 [&_.text-muted-foreground]:text-card-foreground/70',
                    )}
                  />
                </CarouselItem>
              ))}
          </AutoCarousel>
        ) : (
          <div role="status" className={cn('border-2 p-6 sm:p-8', isDark ? 'border-border text-secondary-foreground/80' : 'border-border text-muted-foreground')}>
            {emptyMessage}
          </div>
        )}
      </div>
    </section>
  );
}
