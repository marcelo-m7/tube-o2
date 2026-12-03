import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Check, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { VideoDurationBadge } from '@/components/video/VideoDurationBadge';
import { useAddVideoToPlaylist, PlaylistVideo } from '@/features/playlists';
import { useVideos } from '@/features/videos/queries/useVideos';
import { LazyImage } from '@/shared/components/LazyImage';
import { getReliableYouTubeThumbnailUrl } from '@/shared/lib/youtube';

interface AddVideoDialogProps {
  playlistId: string;
  existingVideos: PlaylistVideo[];
}

export function AddVideoDialog({ playlistId, existingVideos }: AddVideoDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const addingRef = useRef(false);
  const addVideoMutation = useAddVideoToPlaylist();

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [searchQuery]);

  const existingVideoIds = new Set([...existingVideos.map(v => v.video_id), ...addedIds]);

  const { data: videos, isLoading, isError, refetch } = useVideos({
    searchQuery: debouncedSearch,
    limit: 20,
    projection: 'card',
    enabled: open,
  });

  const handleAddVideo = async (videoId: string) => {
    if (addingRef.current || addVideoMutation.isPending || existingVideoIds.has(videoId)) return;
    addingRef.current = true;
    try {
      await addVideoMutation.mutateAsync({ playlistId, videoId });
      setAddedIds(ids => [...ids, videoId]);
    } catch {
      // The mutation hook reports errors; keep the video available for retry.
    } finally {
      addingRef.current = false;
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => {
      if (next && !open) {
        setSearchQuery('');
        setDebouncedSearch('');
        setAddedIds([]);
      }
      setOpen(next);
    }}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="w-4 h-4" />
          {t('playlistDetails.addVideos')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('playlistDetails.addVideoDialogTitle')}</DialogTitle>
          <DialogDescription>
            {t('playlistDetails.addVideoDialogDescription')}
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            aria-label={t('playlistDetails.searchVideosPlaceholder')}
            placeholder={t('playlistDetails.searchVideosPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-11 pl-10 text-base"
          />
        </div>

        <div className="min-w-0 max-h-[min(20rem,45dvh)] overflow-y-auto overscroll-contain space-y-2 mt-2">
          {isLoading || debouncedSearch !== searchQuery.trim() ? (
            <div role="status" aria-label={t('common.loading')} className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : isError ? (
            <div role="alert" className="space-y-3 py-6 text-center">
              <p className="text-sm text-muted-foreground">{t('playlistDetails.videosLoadErrorTitle')}</p>
              <Button variant="outline" onClick={() => void refetch()}>{t('common.retry')}</Button>
            </div>
          ) : videos && videos.length > 0 ? (
            videos.map((video) => {
              const isAdded = existingVideoIds.has(video.id);
              return (
                <div
                  key={video.id}
                  className="flex min-w-0 flex-wrap items-center gap-2 p-2 rounded-lg hover:bg-muted/50 motion-safe:transition-colors"
                >
                  <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                    <LazyImage
                       src={getReliableYouTubeThumbnailUrl(video.thumbnail_url, '/placeholder.svg')}
                      alt=""
                      fallbackSrc="/placeholder.svg"
                      className="h-full w-full object-cover"
                    />
                    <VideoDurationBadge durationSeconds={video.duration_seconds} className="bottom-1 right-1 min-w-8 px-1 py-0.5 text-[0.55rem]" />
                  </div>
                  <div className="flex-1 min-w-[4rem]">
                    <p className="font-medium text-sm line-clamp-1">{video.title}</p>
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      {video.channel_name || t("labels.unknownChannel")}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={isAdded ? 'secondary' : 'default'}
                    disabled={isAdded || addVideoMutation.isPending}
                    onClick={() => handleAddVideo(video.id)}
                    aria-label={`${t(isAdded ? 'playlistDetails.added' : 'playlistDetails.add')}: ${video.title}`}
                    className="min-h-11 h-auto shrink-0 gap-1 whitespace-normal"
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3 h-3" />
                        {t('playlistDetails.added')}
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" />
                        {t('playlistDetails.add')}
                      </>
                    )}
                  </Button>
                </div>
              );
            })
          ) : (
            <p className="text-center text-sm text-muted-foreground py-8">
              {t('playlistDetails.noVideosFound')}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
