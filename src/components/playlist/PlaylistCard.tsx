import { useCatalogOrigin } from '@/shared/hooks/useCatalogNavigation';
import { mediaCard } from '@/components/showcase/mediaCardStyles';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ListVideo, BookOpen, Code, Globe, Lock, GraduationCap, Users, Clock3 } from 'lucide-react';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { formatDuration } from '@/shared/lib/format';
import { isTvCollection, tvArtwork } from '@/entities/playlist/tvTube';
import { LazyImage } from '@/shared/components/LazyImage';
import { cn } from '@/lib/utils';
import { getReliableYouTubeThumbnailUrl, getYouTubeThumbnailSrcSet } from '@/shared/lib/youtube';

interface PlaylistCardProps {
  playlist: Playlist;
  index?: number;
  compact?: boolean;
}

export function PlaylistCard({ playlist, index = 0, compact = false }: PlaylistCardProps) {
  const { t } = useTranslation();
  const origin = useCatalogOrigin();

  // Use thumbnail_url from playlist, fallback to placeholder icon
  const thumbnail = getReliableYouTubeThumbnailUrl(playlist.thumbnail_url, '');
  const artwork = isTvCollection(playlist) ? tvArtwork(playlist, thumbnail || undefined) : undefined;
  const thumbnailUrl = artwork?.src || thumbnail;
  const totalVideos = playlist.video_count ?? 0;
  const totalDuration = playlist.total_duration_seconds ?? 0;
  const collaboratorCount = playlist.collaborator_count ?? 0;

  return (
    <Link
      to={`/playlists/${playlist.id}`} state={origin}
      className={cn("group flex h-full flex-col", mediaCard.surface, mediaCard.standard, mediaCard.linkFocus)}
      style={{ animationDelay: `${index * 0.05}s` }}
    >
      {/* Thumbnail / Header */}
      <div className={mediaCard.thumbnail}>
        {thumbnailUrl ? (
          <LazyImage src={thumbnailUrl} srcSet={getYouTubeThumbnailSrcSet(thumbnailUrl)} sizes={compact ? '(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw' : '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw'} retryOriginalOnResponsiveError alt="" fallbackSrc={artwork?.fallbackSrc ?? "/placeholder.svg"} referrerPolicy={artwork ? "no-referrer" : undefined} className={mediaCard.artworkMotion} />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ListVideo className="w-12 h-12 text-muted-foreground/50" />
          </div>
        )}
        
        {/* Type badge */}
        <div className={cn("absolute top-2 left-2 max-w-[calc(100%-1rem)]", !playlist.is_public && "right-12 max-w-none")}>
          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[0.65rem] font-semibold leading-tight normal-case tracking-normal ${
            playlist.is_ordered 
              ? 'bg-primary/90 text-primary-foreground' 
              : 'bg-black/85 text-white'
          }`}>
            {playlist.is_ordered ? (
              <>
                <GraduationCap className="w-3 h-3" />
                {t('playlists.learningPath')}
              </>
            ) : (
              <>
                <ListVideo className="w-3 h-3" />
                {t('playlists.collection')}
              </>
            )}
          </span>
        </div>

        {/* Visibility badge */}
        {!playlist.is_public && (
          <div className="absolute top-2 right-2">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-500/90 text-yellow-950">
              <Lock className="w-3 h-3" aria-hidden="true" /><span className="sr-only">{t("contentCard.privateCollection")}</span>
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className={cn("flex flex-col flex-1 min-w-0", compact ? "p-2.5 sm:p-3" : mediaCard.body)}>
        <h2 className={cn(mediaCard.title, "group-hover:underline line-clamp-2 mb-1 underline-offset-4", compact ? "text-sm sm:text-base" : "text-base")}>
          {playlist.name}
        </h2>
        
        <p className={cn(mediaCard.metadata, "mb-2 line-clamp-2")}>
          {t('playlists.videoCount', { count: totalVideos })}
          {playlist.author?.username && ` • ${playlist.author.username}`}
        </p>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums mb-2">
          {totalDuration > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock3 className="w-3 h-3" /> {formatDuration(totalDuration)}
            </span>
          )}
          {collaboratorCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <Users className="w-3 h-3" /> {collaboratorCount + 1}
            </span>
          )}
        </div>

        {!compact && <p className="text-muted-foreground text-xs leading-relaxed line-clamp-2 mb-3 flex-1 break-words">
          {playlist.description || t('playlists.noDescription')}
        </p>}

        {/* Metadata tags */}
        <div className={cn("flex flex-wrap gap-2 text-[0.65rem] text-muted-foreground mt-auto normal-case tracking-normal", compact && "hidden")}>
          {playlist.course_code && (
            <span className="flex items-center gap-1 px-2 py-1 rounded-sm bg-muted/50">
              <BookOpen className="w-3 h-3" /> {playlist.course_code}
            </span>
          )}
          {playlist.unit_code && (
            <span className="flex items-center gap-1 px-2 py-1 rounded-sm bg-muted/50">
              <Code className="w-3 h-3" /> {playlist.unit_code}
            </span>
          )}
          <span className="flex items-center gap-1 px-2 py-1 rounded-sm bg-muted/50 uppercase">
            <Globe className="w-3 h-3" /> {playlist.language}
          </span>
        </div>
      </div>
    </Link>
  );
}
