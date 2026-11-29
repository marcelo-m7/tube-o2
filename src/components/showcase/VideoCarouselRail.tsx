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

  return (
    <section className={cn('overflow-x-clip border-y-2 border-border py-6 md:py-10', isDark ? 'bg-secondary text-secondary-foreground' : 'bg-background text-foreground')}>
      <div className="container">
        <SectionHeader
          className="mb-4 gap-3"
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
              <ArrowRight className="h-4 w-4" />
            </Button>
          }
        />

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className={cn(
                  'aspect-video border-2 animate-pulse',
                  isDark ? 'border-border bg-muted/30' : 'border-border bg-muted/60',
                )}
              />
            ))}
          </div>
        ) : videos.length ? (
          <AutoCarousel title={title} itemCount={videos.length} dark={isDark} intervalMs={intervalMs}>
              {videos.map((video) => (
                <CarouselItem key={video.id} className="basis-[84%] sm:basis-1/2 lg:basis-1/3 2xl:basis-1/4">
                  <VideoShowcaseCard
                    video={video}
                    variant="tile"
                    className={cn(
                      'h-full',
                      isDark && 'border-border bg-card text-card-foreground hover:border-primary [&_p]:text-card-foreground/80 [&_.text-muted-foreground]:text-card-foreground/70',
                    )}
                  />
                </CarouselItem>
              ))}
          </AutoCarousel>
        ) : (
          <div className={cn('border-2 p-8', isDark ? 'border-border text-card-foreground/70' : 'border-border text-muted-foreground')}>
            {emptyMessage}
          </div>
        )}
      </div>
    </section>
  );
}
