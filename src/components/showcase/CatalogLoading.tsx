import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const layouts = {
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
}

/** Keep loading geometry aligned with the corresponding content cards. */
export function CatalogLoading({ variant, tone = 'default' }: CatalogLoadingProps) {
  const { t } = useTranslation();
  const { count, layout } = layouts[variant];
  const dark = tone === 'dark';
  const surface = dark ? 'bg-zinc-800' : undefined;
  const person = variant === 'people' || variant === 'list';
  return (
    <div role="status" aria-label={t('common.loading')} aria-busy="true">
      <div aria-hidden="true" className={cn('min-w-0', layout)}>
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className={cn(
            'min-w-0 overflow-hidden border bg-card',
            dark ? 'border-white/15 bg-zinc-900' : 'border-border',
            (person || variant === 'poster' || variant === 'film' || variant === 'rail') && 'rounded-lg',
            person && 'flex items-center gap-3 p-4',
            variant === 'rail' && 'shrink-0 basis-[78%] sm:basis-[calc(50%-0.5rem)] lg:basis-[calc(33.333%-0.667rem)] 2xl:basis-[calc(25%-0.75rem)]',
          )}>
            {person ? <><Skeleton className={cn('h-12 w-12 shrink-0 rounded-full', surface)} /><div className="min-w-0 flex-1 space-y-2"><Skeleton className={cn('h-4 w-3/4', surface)} /><Skeleton className={cn('h-3 w-1/2', surface)} /></div></> : <>
            <Skeleton className={cn('w-full', variant === 'poster' ? 'aspect-[2/3]' : 'aspect-video', surface)} />
            {variant !== 'poster' && <div className={cn('space-y-2', variant === 'rail' || variant === 'film' ? 'p-3' : 'p-4')}>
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
