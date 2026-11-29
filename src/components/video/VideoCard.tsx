"use client";

import type { VideoWithCategory } from "@/entities/video/video.types";
import { catalogChannelRoute } from '@/features/videos/catalogFilters';
import { getVideoRoute } from "@/entities/video/video.routes";
import { formatViewCount } from "@/shared/lib/format";
import { Play, Eye, Heart, ListPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useTranslation } from 'react-i18next';
import { useVideoViewIncrement } from '@/shared/hooks/useVideoViewIncrement';
import { type MouseEvent, memo, useCallback } from "react";
import { LazyImage } from "@/shared/components/LazyImage";
import { getReliableYouTubeThumbnailUrl, getYouTubeThumbnailSrcSet } from "@/shared/lib/youtube";
import { SemanticTagBadge } from "./SemanticTagBadge";
import { EnrichmentIndicator } from "./EnrichmentIndicator";
import { VideoDurationBadge } from "./VideoDurationBadge";

interface VideoCardProps {
  video: VideoWithCategory;
  onClick?: () => void;
  onTagClick?: (tag: string) => void;
  variant?: 'default' | 'compact';
  showDetails?: boolean;
}

const VideoCardComponent = ({ video, onClick, onTagClick, variant = 'default', showDetails = true }: VideoCardProps) => {
  const { t } = useTranslation();
  const { viewCount, showPlus, handleViewIncrement } = useVideoViewIncrement(video.view_count || 0);
  const originalTitle = video.title?.trim();
  const optimizedTitle = video.enrichment?.optimized_title?.trim();
  const displayTitle = originalTitle && originalTitle.toLowerCase() !== video.youtube_id?.toLowerCase()
    ? originalTitle
    : optimizedTitle && optimizedTitle.toLowerCase() !== video.youtube_id?.toLowerCase()
      ? optimizedTitle
      : t('labels.videoTitlePending');
  const summary = video.enrichment?.short_summary?.trim();
  const tags = [...new Set((video.enrichment?.semantic_tags ?? []).map((tag) => tag.trim()).filter(Boolean))].slice(0, 3);
  const normalizedLanguage = (video.language || '').toLowerCase();
  const languageLabel =
    normalizedLanguage === 'pt' ||
    normalizedLanguage === 'en' ||
    normalizedLanguage === 'es' ||
    normalizedLanguage === 'fr'
      ? t(`common.language.${normalizedLanguage}`)
      : normalizedLanguage === 'und' || normalizedLanguage === 'other'
        ? t('common.language.other')
        : video.language;

  const handleClick = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    void handleViewIncrement(video.id);
    if (onClick) {
      event.preventDefault();
      onClick();
    }
  }, [handleViewIncrement, onClick, video.id]);

  return (
    <article
      className={cn(
        "group relative isolate bg-card overflow-hidden transition-colors border border-border hover:border-primary focus-within:border-primary",
        variant === 'default' && "flex h-full flex-col",
        variant === 'default' && showDetails && "min-h-[320px]",
        variant === 'compact' && "flex items-center gap-3 p-2 hover:bg-muted/30 border border-border/40"
      )}
    >
      {/* Thumbnail */}
      <div className={cn(
        "relative aspect-video overflow-hidden",
        variant === 'default' ? "h-auto" : "w-28 h-16 flex-shrink-0 rounded-sm"
      )}>
        <LazyImage
          src={getReliableYouTubeThumbnailUrl(video.thumbnail_url, '/placeholder.svg')}
          alt={displayTitle}
          srcSet={getYouTubeThumbnailSrcSet(video.thumbnail_url)}
          sizes={variant === 'compact' ? '112px' : '(min-width: 1280px) 300px, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 100vw'}
          retryOriginalOnResponsiveError
          fallbackSrc="/placeholder.svg"
          className="w-full h-full object-cover transition-transform duration-200 motion-safe:group-hover:scale-[1.02]"
        />

        <div className="absolute left-2 top-2 z-20 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-1.5">
          {video.is_featured && variant === 'default' && (
            <Badge variant="secondary" className="uppercase px-2 py-1 text-xs">
              {t('labels.featured')}
            </Badge>
          )}
          <Badge
            variant="secondary"
            className={cn(
              "bg-background/90 text-[0.65rem] font-bold uppercase tracking-widest",
              variant === 'compact' && "px-1.5 py-0 text-[0.55rem]"
            )}
          >
            {languageLabel}
          </Badge>
        </div>

          {/* Enrichment indicator */}
          {showDetails && video.enrichment && variant === 'default' && (
            <div className="absolute right-2 top-2 z-10">
              <EnrichmentIndicator size="sm" />
            </div>
          )}

        {/* Overlay on hover */}
        <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/15 transition-colors duration-300 flex items-center justify-center">
          <div className={cn(
            "bg-primary flex items-center justify-center opacity-0 scale-90 transition-[opacity,transform] duration-150 motion-safe:group-hover:scale-100 group-hover:opacity-100 group-focus-within:opacity-100",
            variant === 'default' ? "w-14 h-14" : "w-10 h-10"
          )}>
            <Play className={cn(
              "text-primary-foreground ml-1",
              variant === 'default' ? "w-6 h-6" : "w-4 h-4"
            )} fill="currentColor" />
          </div>
        </div>

        <VideoDurationBadge durationSeconds={video.duration_seconds} className={variant === 'compact' ? 'bottom-1 right-1 min-w-9 px-1.5 py-0.5 text-[0.58rem]' : undefined} />
      </div>

      {/* Content */}
      <div className={cn(
        "flex flex-col",
        variant === 'default' ? "flex-1 space-y-3 p-4" : "min-w-0 flex-1 space-y-1"
      )}>
        <h3 className={cn(
          "font-bold leading-snug line-clamp-2 transition-colors",
          variant === 'default' ? "text-base" : "text-sm"
        )}>
          <Link
            to={getVideoRoute(video)}
            onClick={handleClick}
            className="after:absolute after:inset-0 after:z-30 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring group-hover:underline underline-offset-4"
            title={optimizedTitle && optimizedTitle !== displayTitle ? optimizedTitle : undefined}
          >
            {displayTitle}
          </Link>
        </h3>

        <p className={cn(
          "text-muted-foreground line-clamp-1",
          variant === 'default' ? "text-xs" : "text-2xs"
        )}>
          {variant === 'default' && video.channel_name ? <Link to={catalogChannelRoute(video.channel_name)} className="relative z-40 hover:underline focus-visible:ring-2 focus-visible:ring-ring">{video.channel_name}</Link> : video.channel_name}
        </p>

          {/* Semantic tags */}
          {variant === 'default' && showDetails && summary && (
            <p className="text-xs leading-relaxed text-muted-foreground line-clamp-2">{summary}</p>
          )}
          {variant === 'default' && showDetails && tags.length > 0 && (
            <div className="flex min-h-6 flex-wrap gap-1.5">
              {tags.map((tag, index) => (
                <SemanticTagBadge
                  key={`${tag}-${index}`}
                  tag={tag}
                  className={onTagClick ? 'relative z-40' : undefined}
                  onClick={onTagClick ? () => onTagClick(tag) : undefined}
                />
              ))}
            </div>
          )}

        <div className={cn(
          "flex min-h-[24px] items-center justify-between text-xs text-muted-foreground",
          variant === 'compact' && "hidden",
          variant === 'default' && "mt-auto"
        )}>
          <div className="flex items-center gap-3 relative">
            <span className="inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{formatViewCount(viewCount)}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Heart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{video.favorites_count ?? 0}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <ListPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{video.playlist_add_count ?? 0}</span>
            </span>
            {showPlus && (
              <span className="absolute -right-6 -top-1 text-xs text-green-400 font-semibold animate-pop">+1</span>
            )}
          </div>
          {video.category && (
            <Badge 
              variant="outline" 
              className="max-w-[45%] truncate text-[0.65rem] px-2 py-0.5 uppercase tracking-widest"
              style={{ borderColor: video.category.color }}
            >
              {video.category.name}
            </Badge>
          )}
        </div>
      </div>
    </article>
  );
};

export const VideoCard = memo(VideoCardComponent);
