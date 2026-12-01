import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Carousel, CarouselContent, CarouselNext, CarouselPrevious, type CarouselApi } from '@/components/ui/carousel';
import { cn } from '@/lib/utils';

interface AutoCarouselProps {
  title: string;
  itemCount: number;
  children: ReactNode;
  intervalMs?: number;
  dark?: boolean;
  heading?: ReactNode;
}

export function AutoCarousel({ title, itemCount, children, intervalMs = 4500, dark = false, heading }: AutoCarouselProps) {
  const { t } = useTranslation();
  const sectionRef = useRef<HTMLDivElement>(null);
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
    if (!api || itemCount < 2) return;
    const updateScrollable = () => {
      setScrollable(api.scrollSnapList().length > 1);
      setDragging(false);
    };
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
  }, [api, itemCount]);

  const hasNavigation = scrollable && itemCount > 1;
  const canAutoplay = hasNavigation && !reducedMotion;

  useEffect(() => {
    if (!api || !canAutoplay || paused || hovered || focused || dragging || !visible || !pageVisible) return;
    const timer = window.setInterval(() => {
      if (api.canScrollNext()) api.scrollNext();
      else api.scrollTo(0);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [api, canAutoplay, paused, hovered, focused, dragging, visible, pageVisible, intervalMs]);


  const buttonClass = cn('border-border/20', dark && 'border-white/25 bg-zinc-900 text-white hover:bg-primary hover:text-primary-foreground disabled:opacity-50');

  return (
    <div ref={sectionRef} className="space-y-2">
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
        className="min-w-0 space-y-2"
      >
        {(heading || hasNavigation) && (
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            {heading}
            {hasNavigation && <div className="ml-auto flex items-center gap-1">
              {canAutoplay && (
                <Button type="button" variant="outline" size="icon" className={cn('h-11 w-11 shrink-0', buttonClass)} aria-label={t(paused ? 'homeExhibition.carousel.resume' : 'homeExhibition.carousel.pause')} onClick={() => setPaused(value => !value)}>
                  {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
                </Button>
              )}
              <CarouselPrevious aria-label={t('homeExhibition.carousel.previous')} className={cn('static h-11 w-11 shrink-0 translate-y-0 rounded-none', buttonClass)} />
              <CarouselNext aria-label={t('homeExhibition.carousel.next')} className={cn('static h-11 w-11 shrink-0 translate-y-0 rounded-none', buttonClass)} />
            </div>}
          </div>
        )}
        <CarouselContent className="pb-1">{children}</CarouselContent>
      </Carousel>
    </div>
  );
}
