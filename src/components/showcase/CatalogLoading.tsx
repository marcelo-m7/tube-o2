import { mediaCard } from '@/components/showcase/mediaCardStyles';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const layouts = {
  detail: { count: 1, layout: 'grid gap-3' },
  people: { count: 6, layout: 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3' },
  list: { count: 5, layout: 'grid gap-3' },
  video: { count: 8, layout: 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4' },
  collection: { count: 6, layout: 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3' },
  poster: { count: 6, layout: 'grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6' },
  film: { count: 4, layout: 'grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4' },
  rail: { count: 4, layout: 'flex gap-4 overflow-hidden' },
} as const;

interface CatalogLoadingProps {
  variant: keyof typeof layouts;
  tone?: 'default' | 'dark';
  count?: number;
}

/** Keep loading geometry aligned with the corresponding content cards. */
export function CatalogLoading({ variant, tone = 'default', count: requestedCount }: CatalogLoadingProps) {
  const { t } = useTranslation();
  const { count: defaultCount, layout } = layouts[variant];
  const count = typeof requestedCount === 'number' && Number.isFinite(requestedCount) ? Math.min(12, Math.max(1, Math.floor(requestedCount))) : defaultCount;
  const dark = tone === 'dark';
  const surface = dark ? 'bg-zinc-800' : undefined;
  const person = variant === 'people' || variant === 'list';
  return (
    <div role="status" aria-label={t('common.loading')} aria-busy="true">
      <div aria-hidden="true" className={cn('min-w-0', layout)}>
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className={cn(
            mediaCard.surface, 'bg-card',
            dark ? 'border-white/15 bg-zinc-900' : 'border-border/60',
            person && 'flex items-center gap-3 p-4',
            variant === 'detail' && 'space-y-5 p-4 sm:p-6',
            variant === 'rail' && 'shrink-0 basis-[78%] sm:basis-[calc(50%-0.5rem)] lg:basis-[calc(33.333%-0.667rem)] 2xl:basis-[calc(25%-0.75rem)]',
          )}>
            {variant === 'detail' ? <><Skeleton className={cn('h-6 w-2/3 max-w-xs rounded-md', surface)} /><Skeleton className={cn('h-4 w-4/5 rounded-md', surface)} /><div className="grid grid-cols-2 gap-3"><Skeleton className={cn('h-16 rounded-lg', surface)} /><Skeleton className={cn('h-16 rounded-lg', surface)} /></div><Skeleton className={cn('h-24 w-full rounded-lg', surface)} /></> : person ? <><Skeleton className={cn(variant === 'list' ? 'h-12 w-20 shrink-0 rounded-md' : 'h-12 w-12 shrink-0 rounded-full', surface)} /><div className="min-w-0 flex-1 space-y-2"><Skeleton className={cn('h-4 w-3/4', surface)} /><Skeleton className={cn('h-3 w-1/2', surface)} /></div></> : <>
            <Skeleton className={cn('w-full', variant === 'poster' ? 'aspect-[2/3]' : 'aspect-video', surface)} />
            {variant !== 'poster' && <div className={cn('space-y-2', variant === 'rail' || variant === 'film' ? 'p-3' : mediaCard.body)}>
              <Skeleton className={cn('h-4 w-4/5', surface)} />
              <Skeleton className={cn('h-3 w-1/2', surface)} />
              {(variant === 'collection' || variant === 'video') && <>
                <Skeleton className={cn('h-3 w-full', surface)} />
                <Skeleton className={cn('h-3 w-2/3', surface)} />
              </>}
            </div>}
            </>}
          </div>
        ))}
      </div>
    </div>
  );
}
