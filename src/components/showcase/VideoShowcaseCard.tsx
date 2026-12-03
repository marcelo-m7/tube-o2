import { useCatalogOrigin } from '@/shared/hooks/useCatalogNavigation';
import { Heart, ListPlus, Play, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DiscoveryCategoryIcon } from '@/components/video/DiscoveryCategoryIcon';
import { categoryTone } from '@/entities/category/categoryVisuals';
import { VideoDurationBadge } from '@/components/video/VideoDurationBadge';
import type { HomeHeroVideo } from '@/entities/home/home.types';
import { getVideoRoute } from '@/entities/video/video.routes';
import { LazyImage } from '@/shared/components/LazyImage';
import { formatViewCount } from '@/shared/lib/format';
import { getReliableYouTubeThumbnailUrl, getYouTubeThumbnailSrcSet } from '@/shared/lib/youtube';
import { cn } from '@/lib/utils';

interface VideoShowcaseCardProps {
  video: HomeHeroVideo;
  variant?: 'feature' | 'tile' | 'row';
  className?: string;
  compact?: boolean;
  showSummary?: boolean;
}

function isDisplayableLanguage(language: string | null | undefined) {
  if (!language) return false;

  const normalized = language.trim().toLowerCase();
  return !!normalized && normalized !== 'und' && normalized !== 'n/a' && normalized !== 'unknown';
}

function hasDisplayableSummary(summary: string | null | undefined) {
  return !!summary && summary.trim().length >= 32;
}

export function VideoShowcaseCard({ video, variant = 'tile', className, compact = false, showSummary = false }: VideoShowcaseCardProps) {
  const { t } = useTranslation();
  const origin = useCatalogOrigin();
  const primaryTag = video.semantic_tags?.[0] ?? video.category_name;
  const image = getReliableYouTubeThumbnailUrl(video.thumbnail_url, '/placeholder.svg');
  const hasLanguageBadge = isDisplayableLanguage(video.language);
  const channelName = video.channel_name?.trim() || t('labels.unknownChannel');
  const canRenderSummary = (variant === 'feature' || showSummary) && hasDisplayableSummary(video.summary);

  return (
    <Link
      to={getVideoRoute(video)} state={origin}
      className={cn(
        'group block min-w-0 w-full overflow-hidden rounded-lg border border-border/60 bg-card text-left text-card-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        variant === 'row' && 'grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-3 p-2',
        showSummary && variant === 'tile' && 'flex flex-col',
        className,
      )}
    >
      <div
        className={cn(
          'relative overflow-hidden bg-muted',
          variant === 'feature' && 'aspect-[16/10]',
          variant === 'tile' && 'aspect-video',
          variant === 'row' && 'aspect-video rounded-md',
        )}
      >
        <LazyImage src={image} srcSet={variant === 'feature' ? undefined : getYouTubeThumbnailSrcSet(image)} sizes={variant === 'row' ? '120px' : '(min-width: 1536px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 84vw'} retryOriginalOnResponsiveError fallbackSrc="/placeholder.svg" alt={compact ? '' : video.title} className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]" loading={variant === 'feature' ? 'eager' : 'lazy'} fetchPriority={variant === 'feature' ? 'high' : 'auto'} />
        <VideoDurationBadge durationSeconds={video.duration_seconds} className="font-black" />
        {hasLanguageBadge && (
          <span className="absolute left-2 top-2 rounded-md bg-black/85 px-2 py-1 text-[0.62rem] font-semibold uppercase text-white">
            {video.language}
          </span>
        )}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 motion-safe:scale-95 motion-safe:transition-[opacity,transform] duration-150 motion-safe:group-hover:scale-100 group-hover:opacity-100 group-focus-visible:opacity-100">
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          </span>
        </span>
      </div>

      <div className={cn('min-w-0 space-y-2 p-3 sm:p-4', showSummary && 'flex-1', compact && 'space-y-1.5 p-3', variant === 'row' && 'p-0 pr-2', variant === 'feature' && 'min-h-56')}>
        {!compact && <div className="flex min-w-0 items-center gap-2 overflow-hidden text-[0.65rem] font-black uppercase text-muted-foreground">
          {video.category_name && (
            <span className={cn("inline-flex min-w-0 items-center gap-1 border px-1.5 py-0.5", categoryTone(video.category_slug))}>
              <DiscoveryCategoryIcon slug={video.category_slug ?? ""} className="h-3 w-3 shrink-0" />
              <span className="truncate">{video.category_name}</span>
            </span>
          )}
          {primaryTag && (
            <span className="hidden min-w-0 items-center gap-1 truncate sm:inline-flex">
              <Tag className="h-3 w-3" />
              {primaryTag}
            </span>
          )}
        </div>}
        <h3 className={cn('font-bold leading-tight break-words normal-case tracking-normal', variant === 'feature' ? 'text-xl md:text-2xl' : 'text-sm', 'line-clamp-2')}>
          {video.title}
        </h3>
        {canRenderSummary && <p className="line-clamp-2 text-sm leading-6 text-foreground/80">{video.summary}</p>}
        {compact ? <p className="truncate text-xs text-muted-foreground">{channelName}</p> : <div className="flex min-w-0 flex-wrap items-center gap-3 text-[0.7rem] font-bold uppercase text-muted-foreground">
          <span className="max-w-full truncate">{channelName}</span>
          <span>{formatViewCount(video.view_count)}</span>
          <span className="inline-flex items-center gap-1">
            <Heart className="h-3 w-3" />
            {video.favorites_count}
          </span>
          <span className="inline-flex items-center gap-1">
            <ListPlus className="h-3 w-3" />
            {video.playlist_add_count}
          </span>
        </div>}
      </div>
    </Link>
  );
}
