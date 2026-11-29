import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from '@/components/ui/carousel';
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
}: VideoCarouselRailProps) {
  const isDark = variant === 'dark';
  const { t } = useTranslation();
  const sectionRef = useRef<HTMLElement>(null);
  const [api, setApi] = useState<CarouselApi>();
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(() => document.visibilityState !== 'hidden');
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  const [scrollable, setScrollable] = useState(false);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReducedMotion(media?.matches ?? false);
    const updateVisibility = () => setPageVisible(document.visibilityState !== 'hidden');
    updateMotion();
    updateVisibility();
    media?.addEventListener?.('change', updateMotion);
    document.addEventListener('visibilitychange', updateVisibility);
    const section = sectionRef.current;
    const observer = section && typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), { threshold: 0.15 })
      : undefined;
    if (section && observer) observer.observe(section);
    else setVisible(true);
    return () => {
      observer?.disconnect();
      media?.removeEventListener?.('change', updateMotion);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (!api || isLoading || videos.length < 2) return;
    const updateScrollable = () => setScrollable(api.scrollSnapList().length > 1);
    const startDrag = () => setDragging(true);
    const stopDrag = () => setDragging(false);
    updateScrollable();
    api.on('reInit', updateScrollable);
    api.on('pointerDown', startDrag);
    api.on('pointerUp', stopDrag);
    return () => {
      api.off('reInit', updateScrollable);
      api.off('pointerDown', startDrag);
      api.off('pointerUp', stopDrag);
    };
  }, [api, isLoading, videos.length]);

  const canAutoplay = scrollable && !reducedMotion && !isLoading && videos.length > 1;

  useEffect(() => {
    if (!api || !canAutoplay || paused || hovered || focused || dragging || !visible || !pageVisible) return;
    const timer = window.setInterval(() => {
      if (api.canScrollNext()) api.scrollNext();
      else api.scrollTo(0);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [api, canAutoplay, paused, hovered, focused, dragging, visible, pageVisible]);

  return (
    <section ref={sectionRef} className={cn('overflow-x-clip border-y-2 border-border py-6 md:py-10', isDark ? 'bg-secondary text-secondary-foreground' : 'bg-background text-foreground')}>
      <div className="container">
        <SectionHeader
          className="mb-4 gap-3"
          title={title}
          description={description}
          action={
            <div className="flex flex-wrap items-center gap-2">
              {canAutoplay && (
                <Button type="button" variant="outline" size="icon" aria-label={t(paused ? 'homeExhibition.carousel.resume' : 'homeExhibition.carousel.pause')} onClick={() => setPaused(value => !value)}>
                  {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
                </Button>
              )}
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
            </div>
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
          <Carousel
            opts={{ align: 'start', loop: true, dragFree: false }}
            setApi={setApi}
            aria-label={title}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocusCapture={() => setFocused(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
            }}
            className="px-1 md:px-2"
          >
            <CarouselPrevious
              aria-label={t('homeExhibition.carousel.previous')}
              className={cn(
                'left-0 top-1/2 h-10 w-10 -translate-y-1/2 border-2 lg:-left-12',
                isDark && 'border-border bg-background text-foreground hover:bg-primary hover:text-primary-foreground',
              )}
            />
            <CarouselContent>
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
            </CarouselContent>
            <CarouselNext
              aria-label={t('homeExhibition.carousel.next')}
              className={cn(
                'right-0 top-1/2 h-10 w-10 -translate-y-1/2 border-2 lg:-right-12',
                isDark && 'border-border bg-background text-foreground hover:bg-primary hover:text-primary-foreground',
              )}
            />
          </Carousel>
        ) : (
          <div className={cn('border-2 p-8', isDark ? 'border-border text-card-foreground/70' : 'border-border text-muted-foreground')}>
            {emptyMessage}
          </div>
        )}
      </div>
    </section>
  );
}
