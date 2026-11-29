import {
  useSortable,
} from '@dnd-kit/sortable'; // Corrected import path
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { GripVertical, X, Check } from 'lucide-react';
import type { PlaylistVideo } from '@/features/playlists';
import { Button } from '@/components/ui/button';
import { VideoDurationBadge } from '@/components/video/VideoDurationBadge';
import { playlistVideoRoute } from '@/features/playlists/learningProgress';
import { cn } from '@/lib/utils';
import { getReliableYouTubeThumbnailUrl } from '@/shared/lib/youtube';

interface SortableVideoItemProps {
  item: PlaylistVideo;
  index: number;
  isOrdered: boolean;
  canEdit: boolean;
  canTrackProgress: boolean;
  isWatched: boolean;
  isRemoving: boolean;
  progressPending?: boolean;
  onRemove: () => void;
  onToggleWatched: () => void;
}

export function SortableVideoItem({
  item,
  index,
  isOrdered,
  canEdit,
  canTrackProgress,
  isWatched,
  isRemoving,
  progressPending = false,
  onRemove,
  onToggleWatched,
}: SortableVideoItemProps) {
  const { t } = useTranslation();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.video_id, disabled: !canEdit });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group flex items-center gap-3 p-3 bg-card border border-border rounded-xl transition-[background-color,border-color,box-shadow,opacity,transform] duration-150",
        isDragging && "opacity-50 shadow-lg scale-[1.02]",
        isWatched && "bg-primary/5 border-primary/20"
      )}
    >
      {/* Drag handle (only for editors) */}
      {canEdit && (
        <div
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground transition-colors"
        >
          <GripVertical className="w-5 h-5" />
        </div>
      )}

      {/* Position number (for ordered playlists) */}
      {isOrdered && (
        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium shrink-0">
          {index + 1}
        </div>
      )}

      {/* Progress checkbox */}
      {canTrackProgress && item.video && (
        <button
          type="button"
          aria-pressed={isWatched}
          aria-label={t(isWatched ? 'playlistDetails.markUnwatched' : 'playlistDetails.markWatched', { title: item.video?.title ?? item.video_id })}
          disabled={progressPending}
          onClick={(e) => {
            e.preventDefault();
            onToggleWatched();
          }}
          className={cn(
            "w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isWatched
              ? "bg-primary border-primary text-primary-foreground"
              : "border-muted-foreground/30 hover:border-primary/50"
          )}
        >
          {isWatched && <Check className="w-4 h-4" />}
        </button>
      )}

      {/* Thumbnail */}
      <Link
        to={item.video ? playlistVideoRoute(item.video, item.playlist_id) : '/videos'}
        className="relative w-24 h-14 rounded-lg overflow-hidden shrink-0 group-hover:ring-2 ring-primary/50 transition-shadow duration-150"
      >
        <img
            src={getReliableYouTubeThumbnailUrl(item.video?.thumbnail_url, '/placeholder.svg')}
          alt={item.video?.title}
          className="w-full h-full object-cover"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            target.src = '/placeholder.svg'; // Fallback to placeholder
            target.onerror = null;
          }}
        />
        <VideoDurationBadge durationSeconds={item.video?.duration_seconds} className="bottom-1 right-1 min-w-9 rounded px-1.5 py-0.5 text-[0.6rem]" />
      </Link>

      {/* Video info */}
      <Link
        to={item.video ? playlistVideoRoute(item.video, item.playlist_id) : '/videos'}
        className="flex-1 min-w-0"
      >
        <h3 className={cn(
          "font-medium line-clamp-1 group-hover:opacity-75 transition-opacity",
          isWatched && "text-muted-foreground"
        )}>
          {item.video?.title}
        </h3>
        <p className="text-sm text-muted-foreground line-clamp-1">
          {item.video?.channel_name}
        </p>
      </Link>

      {/* Remove button (only for editors) */}
      {canEdit && (
        <Button
          variant="ghost"
          size="icon"
          disabled={isRemoving}
          onClick={(e) => {
            e.preventDefault();
            onRemove();
          }}
          className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10 disabled:opacity-100"
          aria-label={isRemoving ? t('common.loading') : t('common.delete')}
        >
          {isRemoving ? <span className="w-4 h-4 animate-spin rounded-full border-2 border-destructive/30 border-t-destructive" /> : <X className="w-4 h-4" />}
        </Button>
      )}
    </div>
  );
}
