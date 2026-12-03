import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { GripVertical, X, Check, ChevronUp, ChevronDown } from 'lucide-react';
import type { PlaylistVideo } from '@/features/playlists';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useCatalogOrigin } from '@/shared/hooks/useCatalogNavigation';
import { Button } from '@/components/ui/button';
import { VideoDurationBadge } from '@/components/video/VideoDurationBadge';
import { playlistVideoRoute } from '@/features/playlists/learningProgress';
import { cn } from '@/lib/utils';
import { LazyImage } from '@/shared/components/LazyImage';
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
  editingDisabled?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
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
  editingDisabled = false,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
  onRemove,
  onToggleWatched,
}: SortableVideoItemProps) {
  const { t } = useTranslation();
  const origin = useCatalogOrigin();
  const title = item.video?.title || item.video_id;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.video_id, disabled: !canEdit || editingDisabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group min-w-0 flex flex-wrap items-center gap-2 sm:gap-3 p-3 bg-card border border-border/60 rounded-lg motion-safe:transition-colors",
        isDragging && "opacity-70 shadow-lg",
        isWatched && "bg-primary/5 border-primary/20"
      )}
    >
      {canEdit && (
        <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
          disabled={editingDisabled} aria-label={t('curationControls.drag', {title})}
          className="hidden h-11 w-11 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:flex cursor-grab active:cursor-grabbing">
          <GripVertical className="h-5 w-5" aria-hidden="true" />
        </button>
      )}

      {/* Position number (for ordered playlists) */}
      {isOrdered && (
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium shrink-0">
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
            "w-11 h-11 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
        to={item.video ? playlistVideoRoute(item.video, item.playlist_id) : '/videos'} state={origin}
        aria-label={title} tabIndex={-1}
        className="relative w-16 sm:w-24 aspect-video rounded-md overflow-hidden shrink-0 group-hover:ring-2 ring-primary/50 motion-safe:transition-shadow"
      >
        <LazyImage src={getReliableYouTubeThumbnailUrl(item.video?.thumbnail_url, '/placeholder.svg')} alt="" fallbackSrc="/placeholder.svg" />
        <VideoDurationBadge durationSeconds={item.video?.duration_seconds} className="bottom-1 right-1 min-w-9 rounded px-1.5 py-0.5 text-[0.6rem]" />
      </Link>

      {/* Video info */}
      <Link
        to={item.video ? playlistVideoRoute(item.video, item.playlist_id) : '/videos'} state={origin}
        className="flex-1 min-w-[4rem] rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <h3 className={cn(
          "font-medium normal-case tracking-normal text-sm sm:text-base line-clamp-2 break-words group-hover:opacity-75",
          isWatched && "text-muted-foreground"
        )}>
          {title}
        </h3>
        <p className="text-sm text-muted-foreground line-clamp-1">
          {item.video?.channel_name || t("labels.unknownChannel")}
        </p>
      </Link>

      {canEdit && (
        <div className="flex w-full shrink-0 flex-wrap justify-end gap-1 border-t border-border/20 pt-2 sm:w-auto sm:border-0 sm:pt-0">
          <Button type="button" variant="outline" size="icon" className="h-11 w-11 rounded-md" disabled={editingDisabled || !canMoveUp} aria-label={t('curationControls.up',{title})} onClick={onMoveUp}>
            <ChevronUp className="h-5 w-5" aria-hidden="true" />
          </Button>
          <Button type="button" variant="outline" size="icon" className="h-11 w-11 rounded-md" disabled={editingDisabled || !canMoveDown} aria-label={t('curationControls.down',{title})} onClick={onMoveDown}>
            <ChevronDown className="h-5 w-5" aria-hidden="true" />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11 rounded-md text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={editingDisabled || isRemoving} aria-label={t('curationControls.remove',{title})}>
                {isRemoving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-destructive/30 border-t-destructive" aria-hidden="true" /> : <X className="h-5 w-5" aria-hidden="true" />}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="w-[calc(var(--o2-dialog-safe-width)-0.5rem)] max-w-md rounded-lg">
              <AlertDialogHeader>
                <AlertDialogTitle>{t('curationControls.removeTitle')}</AlertDialogTitle>
                <AlertDialogDescription className="break-words">{t('curationControls.removeHint',{title})}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="[&_button]:min-h-11">
                <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onRemove}>{t('curationControls.removeAction')}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </div>
  );
}
