import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { usePlaylistById, useDeletePlaylist } from '@/features/playlists/queries/usePlaylists';
import { usePlaylistVideos } from '@/features/playlists/queries/usePlaylistVideos';
import { usePlaylistCollaborators } from '@/features/playlists/queries/usePlaylistCollaborators';
import { summarizePlaylistProgress, canViewPlaylist, playlistVideoRoute } from '@/features/playlists/learningProgress';
import { usePlaylistProgress } from '@/features/playlists/queries/usePlaylistProgress';
import { useCanEditPlaylist, useIsPlaylistAuthor } from '@/features/playlists/usePlaylistUtils';
import { useMetaTags } from '@/shared/hooks/useMetaTags';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, ListVideo, Trash2, Edit, Loader2, Lock, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/useAuth';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { PlaylistProgressBar } from '@/components/playlist/PlaylistProgressBar';
import { SortableVideoList } from '@/components/playlist/SortableVideoList';
import { PlaylistCollaboratorsDialog } from '@/components/playlist/PlaylistCollaboratorsDialog';
import { AddVideoDialog } from '@/components/playlist/AddVideoDialog';
import { CollectionCommunity } from '@/features/playlists/components/CollectionCommunity';
import { CollectionBrowser } from '@/features/playlists/components/CollectionBrowser';
import { RelatedCollections } from '@/features/playlists/components/RelatedCollections';
import { PlaylistDetailsHeader } from '@/features/playlists/components/PlaylistDetailsHeader';
import { isTvCollection, isTvFilmCollection, tvArtwork, tvFilmsRoute, tvSeries, tvProgramRoute } from '@/entities/playlist/tvTube';
import { getReliableYouTubeThumbnailUrl } from '@/shared/lib/youtube';
import { ShareLinkButton } from '@/components/showcase/ShareLinkButton';
import { MediaBillboard } from '@/components/showcase/MediaBillboard';
import { formatDuration } from '@/shared/lib/format';
import { readWatchHistory, watchHistoryScope } from '@/features/videos/watchHistory';
import { collectionResumeEntries } from '@/features/playlists/collectionBrowse';
import { TvSeasonNavigation } from '@/features/playlists/components/TvSeasonNavigation';

const PlaylistDetails = () => {
  const { t } = useTranslation();
  const { playlistId } = useParams<{ playlistId: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const { data: playlist, isLoading: playlistLoading, isError: playlistError } = usePlaylistById(playlistId);
  const { data: playlistVideos, isLoading: videosLoading, isError: videosError, refetch: refetchVideos } = usePlaylistVideos(playlistId);
  const { data: playlistProgress, isLoading: progressLoading, isError: progressError, refetch: refetchProgress } = usePlaylistProgress(playlistId);
  const { data: collaborators, isLoading: collaboratorsLoading } = usePlaylistCollaborators(playlist?.id);

  const deletePlaylistMutation = useDeletePlaylist();
  const [managePlaylistId, setManagePlaylistId] = useState<string | null>(null);

  const isAuthor = useIsPlaylistAuthor(playlist);
  const canEdit = useCanEditPlaylist(playlist);

  useMetaTags({
    title: playlist?.is_public && playlist.name ? `${playlist.name} | Tube O2` : 'Tube O2',
    description: (playlist?.is_public ? playlist.description : undefined) || t('playlistDetails.metaFallbackDescription'),
    image: playlist?.is_public ? tvArtwork(playlist).src || undefined : undefined,
    type: 'website',
  });

  const handleDeletePlaylist = async () => {
    if (!playlistId) return;
    await deletePlaylistMutation.mutateAsync(playlistId);
    navigate('/playlists');
  };

  const { total: totalVideos, watched: watchedVideos, next: nextVideo } = summarizePlaylistProgress(playlistVideos ?? [], playlistProgress ?? []);

  if (playlistLoading || authLoading || (playlist && !playlist.is_public && !!user && collaboratorsLoading)) {
    return (
      <MainLayout>
        <div className="container py-8">
          <Skeleton className="h-10 w-48 mb-6" />
          <div className="flex items-center gap-4 mb-4">
            <Skeleton className="w-16 h-16 rounded-2xl" />
            <div>
              <Skeleton className="h-8 w-64 mb-2" />
              <Skeleton className="h-5 w-48" />
            </div>
          </div>
          <Skeleton className="h-20 w-full mb-6" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
        </div>
      </MainLayout>
    );
  }

  if (playlistError || !playlist) {
    return (
      <MainLayout>
        <div className="container py-16 text-center">
          <h1 className="text-3xl font-bold mb-4">{t('playlistDetails.notFoundTitle')}</h1>
          <p className="text-muted-foreground mb-8">{t('playlistDetails.notFoundDescription')}</p>
          <Button onClick={() => navigate('/playlists')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t('playlistDetails.backToPlaylists')}
          </Button>
        </div>
      </MainLayout>
    );
  }

  const canView = canViewPlaylist(playlist, user?.id, collaborators ?? [], canEdit);

  if (!canView) {
    return (
      <MainLayout>
        <div className="container py-16 text-center">
          <Lock className="w-16 h-16 mb-4 opacity-50 mx-auto" />
          <h1 className="text-3xl font-bold mb-4">{t('playlistDetails.privateTitle')}</h1>
          <p className="text-muted-foreground mb-8">{t('playlistDetails.privateDescription')}</p>
          <Button onClick={() => navigate('/playlists')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t('playlistDetails.backToPlaylists')}
          </Button>
        </div>
      </MainLayout>
    );
  }

  const isCasual = !playlist.is_ordered && !playlist.course_code && !playlist.unit_code;
  const manage = canEdit && managePlaylistId === playlist.id;
  const isTv = isTvCollection(playlist);
  const isFilmCollection = isTvFilmCollection(playlist);
  const backRoute = isFilmCollection ? tvFilmsRoute : isTv ? tvProgramRoute(tvSeries(playlist)) : isCasual ? '/playlists?type=collection' : '/playlists';
  const playlistThumbnail = getReliableYouTubeThumbnailUrl(
    playlist.thumbnail_url || playlistVideos?.[0]?.video?.thumbnail_url,
    '/placeholder.svg',
  );

  const artwork = tvArtwork(playlist, playlistThumbnail);
  const resumeEntries = isTv ? collectionResumeEntries(playlistVideos ?? [], readWatchHistory(watchHistoryScope(user?.id)), !progressLoading && !progressError ? playlistProgress ?? [] : []) : [];
  const resume = resumeEntries[0];
  const firstVideo = resume?.video ?? (isTv && !progressLoading && !progressError ? nextVideo?.video : undefined) ?? playlistVideos?.find(entry => entry.video)?.video;
  const nextPlayable = resume?.video ?? nextVideo?.video;

  return (
    <MainLayout>
      {isTv && <MediaBillboard
        title={playlist.name}
        kicker="TV Tube"
        description={playlist.description || undefined}
        image={artwork.src}
        imageFallback={artwork.fallbackSrc}
        className="[&_p]:line-clamp-4"
        actions={<>
          {firstVideo && <Button asChild><Link to={playlistVideoRoute(firstVideo, playlist.id, resume?.position)}><Play className="h-4 w-4 fill-current" aria-hidden="true" />{resume ? t('watchHistory.resume', {time:formatDuration(resume.position)}) : t(watchedVideos > 0 && nextVideo?.video ? 'tvTube.continueWatching' : 'streaming.watch')}</Link></Button>}
          <Button asChild variant="outline" className="border-white/30 bg-black/50 text-white hover:bg-white hover:text-black"><Link to={backRoute}><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t(isFilmCollection ? 'tvTube.backToFilms' : 'tvTube.backToProgram')}</Link></Button>
        </>}
      >
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-200">
          <span>{playlist.author?.username ? t('playlistDetails.byAuthor', { author: playlist.author.display_name || playlist.author.username }) : t('playlistDetails.anonymousAuthor')}</span>
          <span>{t('tvTube.videoCount', { count: playlist.video_count ?? totalVideos })}</span>
          {!!playlist.total_duration_seconds && <span>{formatDuration(playlist.total_duration_seconds)}</span>}
        </div>
      </MediaBillboard>}
      <div className="container py-5 md:py-8">
        {!isTv && <>
          <Button asChild variant="ghost" className="mb-6 text-muted-foreground hover:text-foreground">
            <Link to={backRoute}><ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />{t('playlistDetails.backToPlaylists')}</Link>
          </Button>
          <PlaylistDetailsHeader playlist={playlist} thumbnail={playlistThumbnail} />
        </>}
        {playlist.is_public && <div className="mb-4"><ShareLinkButton title={playlist.name} path={`/playlists/${playlist.id}`} image={artwork.src} description={playlist.description || undefined} /></div>}
        {isTv && !isFilmCollection && <TvSeasonNavigation playlist={playlist} />}
        <CollectionCommunity playlist={playlist} isAuthor={isAuthor} canEdit={canEdit} />

        {(!isCasual || isTv) && totalVideos > 0 && (
          <section className="mb-8 border-2 border-border bg-card p-4 shadow-sm" aria-label={t('playlistDetails.yourProgress')}>
            {user && progressLoading ? <Skeleton className="h-12 w-full" /> : user && progressError ? (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <span>{t('playlistDetails.progressUnavailable')}</span>
                <Button variant="outline" size="sm" onClick={() => void refetchProgress()}>{t('videos.retry')}</Button>
              </div>
            ) : (
              <>
                {user && <PlaylistProgressBar watched={watchedVideos} total={totalVideos} />}
                {nextPlayable && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase text-muted-foreground">{t(resume ? 'watchHistory.title' : 'playlistDetails.nextVideo')}</p>
                      <p className="line-clamp-2 font-semibold">{nextPlayable.title}</p>
                    </div>
                    <Button asChild><Link to={playlistVideoRoute(nextPlayable, playlist.id, resume?.position)}><Play className="mr-2 h-4 w-4" aria-hidden="true" />{resume ? t('watchHistory.resume', {time:formatDuration(resume.position)}) : t(isTv ? (watchedVideos > 0 ? 'tvTube.continueWatching' : 'tvTube.startWatching') : (watchedVideos > 0 ? 'playlistDetails.continueLearning' : 'playlistDetails.startLearning'))}</Link></Button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {canEdit && <div className="flex flex-wrap gap-2 mb-5">
          {canEdit && (
            <>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => navigate(`/playlists/${playlist.id}/edit`)}>
                <Edit className="w-4 h-4" /> {t('playlistDetails.editPlaylist')}
              </Button>
              
              <AddVideoDialog playlistId={playlist.id} existingVideos={playlistVideos || []} />
              {isCasual && <Button size="sm" variant={manage ? 'default' : 'outline'} aria-pressed={manage} onClick={() => setManagePlaylistId(manage ? null : playlist.id)}>{t('playlistDetails.manageVideos')}</Button>}

              {isAuthor && (
                <PlaylistCollaboratorsDialog playlistId={playlist.id} isAuthor={isAuthor} />
              )}
              {isAuthor && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm" className="gap-2">
                      <Trash2 className="w-4 h-4" /> {t('playlistDetails.deletePlaylist')}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t('playlistDetails.confirmDeleteTitle')}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {t('playlistDetails.confirmDeleteDescription', { playlistName: playlist.name })}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDeletePlaylist} disabled={deletePlaylistMutation.isPending}>
                        {deletePlaylistMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                        {t('common.delete')}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </>
          )}
        </div>}

        <div className="mb-4 border-t-2 border-border pt-5">
          <h2 className="text-2xl font-black">{t('playlistDetails.videosInPlaylist')}</h2>
        </div>

        {videosLoading ? <div aria-busy="true" className="grid grid-cols-2 gap-3 md:grid-cols-3">{Array.from({length:6},(_,i)=><Skeleton key={i} className="aspect-[4/3] w-full" />)}</div> : videosError ? (
          <div className="text-center py-12 text-muted-foreground">
            <ListVideo className="w-16 h-16 mb-4 opacity-50 mx-auto" />
            <p className="text-lg font-medium mb-2">{t('playlistDetails.videosLoadErrorTitle')}</p>
            <p className="mb-6">{t('playlistDetails.videosLoadErrorDescription')}</p>
            <Button variant="outline" onClick={()=>void refetchVideos()}>{t('videos.retry')}</Button>
          </div>
        ) : playlistVideos && playlistVideos.length > 0 ? (
          isCasual && !manage ? <CollectionBrowser key={playlist.id} playlistId={playlist.id} videos={playlistVideos} resumeEntries={resumeEntries} /> : <SortableVideoList
            playlistId={playlist.id}
            videos={playlistVideos}
            progress={playlistProgress || []}
            progressAvailable={!progressLoading && !progressError}
            canEdit={canEdit}
            isOrdered={playlist.is_ordered}
          />
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <ListVideo className="w-16 h-16 mb-4 opacity-50 mx-auto" />
            <p className="text-lg font-medium mb-2">{t('playlistDetails.noVideosTitle')}</p>
            <p className="mb-6">{t(isCasual ? 'playlistDetails.emptyCollection' : 'playlistDetails.noVideosDescription')}</p>
          </div>
        )}
        {isCasual && playlist.is_public && <RelatedCollections playlist={playlist} />}
      </div>
    </MainLayout>
  );
};

export default PlaylistDetails;
