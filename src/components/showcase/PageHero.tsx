import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PageHeroProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  aside?: ReactNode;
  className?: string;
  contentClassName?: string;
  animateEntrance?: boolean;
  compact?: boolean;
}

export function PageHero({
  eyebrow,
  title,
  description,
  actions,
  aside,
  className,
  contentClassName,
  animateEntrance = false,
  compact = false,
}: PageHeroProps) {
  const titleDelayClass = eyebrow ? 'animation-delay-70' : 'animation-delay-0';
  const descriptionDelayClass = eyebrow ? 'animation-delay-140' : 'animation-delay-70';
  const actionsDelayClass = eyebrow ? 'animation-delay-210' : 'animation-delay-140';

  return (
    <section className={cn('border-b-2 border-border bg-background text-foreground', className)}>
      <div className={cn('container grid min-w-0 lg:items-center', aside && 'lg:grid-cols-[0.92fr_1.08fr]', compact ? 'gap-5 py-6 md:py-8' : 'gap-10 py-10 md:py-14 lg:py-20')}>
        <div className={cn('min-w-0 max-w-3xl', compact ? 'space-y-3' : 'space-y-6', contentClassName)}>
          {eyebrow && (
            <p
              className={cn(
                'text-xs font-black uppercase text-muted-foreground',
                animateEntrance && 'animate-home-hero-item animation-delay-0',
              )}
            >
              {eyebrow}
            </p>
          )}
          <h1
            className={cn(
              'font-black leading-[0.98] break-words',
              compact ? 'text-3xl sm:text-4xl lg:text-5xl' : 'text-5xl md:text-7xl xl:text-8xl',
              animateEntrance && `animate-home-hero-item ${titleDelayClass}`,
            )}
          >
            {title}
          </h1>
          {description && (
            <p
              className={cn(
                'max-w-2xl break-words text-base leading-relaxed text-muted-foreground',
                !compact && 'md:text-xl md:leading-8',
                animateEntrance && `animate-home-hero-item ${descriptionDelayClass}`,
              )}
            >
              {description}
            </p>
          )}
          {actions && (
            <div
              className={cn(
                'flex min-w-0 flex-wrap gap-2 [&_button]:min-h-11 [&_button]:max-w-full [&_button]:whitespace-normal [&_a]:min-h-11 [&_a]:max-w-full [&_a]:whitespace-normal',
                animateEntrance && `animate-home-hero-item ${actionsDelayClass}`,
              )}
            >
              {actions}
            </div>
          )}
        </div>
        {aside && (
          <div className={cn('min-w-0', animateEntrance && 'animate-home-hero-aside animation-delay-140')}>
            {aside}
          </div>
        )}
      </div>
    </section>
  );
}
