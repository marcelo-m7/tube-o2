import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Check, ListVideo, Play } from 'lucide-react';
import { LazyImage } from '@/shared/components/LazyImage';
import { getReliableYouTubeThumbnailUrl } from '@/shared/lib/youtube';
import { formatDuration } from '@/shared/lib/format';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PlaylistProgressBar } from '@/components/playlist/PlaylistProgressBar';
import { isTvCollection } from '@/entities/playlist/tvTube';
import { readTvChapters } from '@/entities/playlist/tvChapters';
import { useAuth } from '@/features/auth/useAuth';
import { usePlaylistById } from '../queries/usePlaylists';
import { usePlaylistVideos } from '../queries/usePlaylistVideos';
import { usePlaylistCollaborators } from '../queries/usePlaylistCollaborators';
import { usePlaylistProgress, useMarkVideoWatched } from '../queries/usePlaylistProgress';
import { useCanEditPlaylist } from '../usePlaylistUtils';
import { canViewPlaylist, getPlaylistSequence, playlistVideoRoute, summarizePlaylistProgress } from '../learningProgress';

export function PlaylistPlayerContext({ playlistId, videoId }: { playlistId: string; videoId: string }) {
  const { t } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const playlist = usePlaylistById(playlistId);
  const collaborators = usePlaylistCollaborators(playlist.data?.id);
  const canEdit = useCanEditPlaylist(playlist.data);
  const permitted = !!playlist.data && canViewPlaylist(playlist.data, user?.id, collaborators.data ?? [], canEdit);
  const videos = usePlaylistVideos(permitted ? playlistId : undefined);
  const progress = usePlaylistProgress(permitted ? playlistId : undefined);
  const mark = useMarkVideoWatched();
  if (authLoading || playlist.isLoading || (!!user && !!playlist.data && !playlist.data.is_public && collaborators.isLoading) || (permitted && videos.isLoading)) {
    return <Skeleton className="h-24 w-full" />;
  }
  if (!permitted || !playlist.data) return null;
  if (videos.isError) return <div role="alert" className="border border-border p-3 flex flex-wrap items-center justify-between gap-2"><span>{t('playlistDetails.sequenceUnavailable')}</span><Button size="sm" variant="outline" onClick={() => void videos.refetch()}>{t('videos.retry')}</Button></div>;
  const sequence = getPlaylistSequence(videos.data ?? [], videoId);
  if (!sequence) return null;
  const summary = summarizePlaylistProgress(videos.data ?? [], progress.data ?? []);
  const isCasual = !playlist.data.is_ordered && !playlist.data.course_code && !playlist.data.unit_code;
  const tracksProgress = !isCasual || isTvCollection(playlist.data);
  const watched = progress.data?.some((item) => item.video_id === videoId && item.watched) ?? false;
  const currentVideo = videos.data?.find(item => item.video_id === videoId)?.video;
  const chapters = isTvCollection(playlist.data) && currentVideo
    ? readTvChapters(playlist.data.metadata, currentVideo.youtube_id, currentVideo.duration_seconds)
    : [];
  const previous = sequence.previous?.video;
  const next = sequence.next?.video;
  return (
    <section aria-label={t('playlistDetails.sequenceTitle')} className="min-w-0 rounded-lg border border-border/60 bg-card p-3 space-y-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <Link to={`/playlists/${playlistId}`} className="inline-flex min-w-0 items-center gap-2 break-words font-semibold hover:underline"><ListVideo className="h-4 w-4 shrink-0" aria-hidden="true" />{playlist.data.name}</Link>
          <p className="text-xs text-muted-foreground">{t('playlistDetails.sequencePosition', {position: sequence.position, total: sequence.total})}</p>
        </div>
        {user && tracksProgress && !progress.isError && !progress.isLoading && (
          <Button size="sm" className="min-h-11 whitespace-normal" variant={watched ? 'outline' : 'default'} disabled={mark.isPending || progress.isFetching} aria-pressed={watched} onClick={() => mark.mutate({playlistId, videoId, watched: !watched})}>
            <Check className="mr-2 h-4 w-4" aria-hidden="true" />{t(watched ? 'playlistDetails.sequenceMarkUnwatched' : 'playlistDetails.sequenceMarkWatched')}
          </Button>
        )}
      </div>
      {user && tracksProgress && (progress.isError ? <div role="alert" className="flex flex-wrap gap-2 items-center text-sm">{t('playlistDetails.progressUnavailable')}<Button size="sm" variant="outline" onClick={() => void progress.refetch()}>{t('videos.retry')}</Button></div>
        : progress.isLoading ? <Skeleton className="h-8 w-full" /> : <PlaylistProgressBar watched={summary.watched} total={summary.total} />)}
      {currentVideo && chapters.length > 0 && (
        <details className="space-y-2 border-t border-border pt-3" open>
          <summary className="cursor-pointer rounded-sm text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
            {t('playlistDetails.chaptersTitle')}
          </summary>
          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {chapters.map(chapter => (
              <li key={chapter.startSeconds}>
                <Link to={playlistVideoRoute(currentVideo, playlistId, chapter.startSeconds)}
                  preventScrollReset
                  className="flex min-h-11 items-center gap-3 rounded-sm px-2 py-2 text-sm hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                  <span className="shrink-0 tabular-nums text-muted-foreground">{formatDuration(chapter.startSeconds)}</span>
                  <span className="min-w-0 break-words">{chapter.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
      <nav aria-label={t('playlistDetails.sequenceTitle')} className="grid min-w-0 gap-2 sm:grid-cols-2">
        {previous && <Link to={playlistVideoRoute(previous, playlistId)} className="group flex min-h-16 min-w-0 items-center gap-3 rounded-md border border-border/60 px-3 py-2 hover:border-primary focus-visible:ring-2 focus-visible:ring-ring">
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0"><span className="block text-xs text-muted-foreground">{t('playlistDetails.sequencePrevious')}</span><span className="line-clamp-2 break-words text-sm font-semibold group-hover:underline">{previous.title}</span></span>
        </Link>}
        {next ? <Link to={playlistVideoRoute(next, playlistId)} className="group flex min-h-16 min-w-0 items-center gap-3 rounded-md border border-primary/50 bg-primary/10 px-3 py-2 hover:border-primary focus-visible:ring-2 focus-visible:ring-ring">
          <LazyImage src={getReliableYouTubeThumbnailUrl(next.thumbnail_url, '/placeholder.svg')} fallbackSrc="/placeholder.svg" alt="" fallbackClassName="aspect-video h-auto w-20 shrink-0 rounded" />
          <span className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">{t('playlistDetails.sequenceNext')}</span><span className="line-clamp-2 break-words text-sm font-semibold group-hover:underline">{next.title}</span>{!!next.duration_seconds && next.duration_seconds > 0 && <span className="text-xs tabular-nums text-muted-foreground">{formatDuration(next.duration_seconds)}</span>}</span>
          <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link> : <Button asChild variant="outline" size="sm" className="min-h-11"><Link to={`/playlists/${playlistId}`}>{t('playlistDetails.sequenceBack')}</Link></Button>}
      </nav>
    </section>
  );
}
