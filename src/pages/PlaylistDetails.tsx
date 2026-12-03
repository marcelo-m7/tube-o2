import { useCatalogOrigin, useCatalogReturn } from '@/shared/hooks/useCatalogNavigation';
import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { usePlaylistById, useDeletePlaylist } from '@/features/playlists/queries/usePlaylists';
import { usePlaylistVideos } from '@/features/playlists/queries/usePlaylistVideos';
import { usePlaylistCollaborators } from '@/features/playlists/queries/usePlaylistCollaborators';
import { summarizePlaylistProgress, canViewPlaylist, playlistVideoRoute } from '@/features/playlists/learningProgress';
import { usePlaylistProgress } from '@/features/playlists/queries/usePlaylistProgress';
import { useCanEditPlaylist, useIsPlaylistAuthor } from '@/features/playlists/usePlaylistUtils';
import { useMetaTags } from '@/shared/hooks/useMetaTags';
import { CatalogState } from '@/components/showcase/CatalogState';
import { CatalogLoading } from '@/components/showcase/CatalogLoading';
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

  const { data: playlist, isLoading: playlistLoading, isError: playlistError, refetch: refetchPlaylist } = usePlaylistById(playlistId);
  const { data: playlistVideos, isLoading: videosLoading, isError: videosError, refetch: refetchVideos } = usePlaylistVideos(playlistId);
  const { data: playlistProgress, isLoading: progressLoading, isError: progressError, refetch: refetchProgress } = usePlaylistProgress(playlistId);
  const { data: collaborators, isLoading: collaboratorsLoading } = usePlaylistCollaborators(playlist?.id);

  const origin = useCatalogOrigin();
  const isTv = !!playlist && isTvCollection(playlist);
  const isFilmCollection = !!playlist && isTvFilmCollection(playlist);
  const isCasual = !!playlist && !playlist.is_ordered && !playlist.course_code && !playlist.unit_code;
  const backRoute = isFilmCollection ? tvFilmsRoute : isTv && playlist ? tvProgramRoute(tvSeries(playlist)) : isCasual ? '/playlists?type=collection' : '/playlists';
  const { labelKey: returnLabel, ...returnLink } = useCatalogReturn(backRoute, isFilmCollection ? 'tvTube.backToFilms' : isTv ? 'tvTube.backToProgram' : 'playlistDetails.backToPlaylists');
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
        <div className="container py-8">
          <CatalogState kind={playlistError ? 'error' : 'empty'} title={t(playlistError ? 'playlistDetails.loadError' : 'playlistDetails.notFoundTitle')} description={playlistError ? undefined : t('playlistDetails.notFoundDescription')} action={playlistError ? <Button onClick={() => void refetchPlaylist()}>{t('common.retry')}</Button> : <Button asChild><Link {...returnLink}>{t(returnLabel)}</Link></Button>} />
        </div>
      </MainLayout>
    );
  }

  const canView = canViewPlaylist(playlist, user?.id, collaborators ?? [], canEdit);

  if (!canView) {
    return (
      <MainLayout>
        <div className="container py-8">
          <CatalogState kind="empty" icon={Lock} title={t('playlistDetails.privateTitle')} description={t('playlistDetails.privateDescription')} action={<Button asChild><Link {...returnLink}>{t(returnLabel)}</Link></Button>} />
        </div>
      </MainLayout>
    );
  }

  const manage = canEdit && managePlaylistId === playlist.id;
  const playlistThumbnail = getReliableYouTubeThumbnailUrl(
    playlist.thumbnail_url || playlistVideos?.[0]?.video?.thumbnail_url,
    '/placeholder.svg',
  );

  const artwork = tvArtwork(playlist, playlistThumbnail);
  const resumeEntries = isCasual || isTv ? collectionResumeEntries(playlistVideos ?? [], readWatchHistory(watchHistoryScope(user?.id)), !progressLoading && !progressError ? playlistProgress ?? [] : []) : [];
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
          {firstVideo && <Button asChild><Link to={playlistVideoRoute(firstVideo, playlist.id, resume?.position)} state={origin}><Play className="h-4 w-4 fill-current" aria-hidden="true" />{resume ? t('watchHistory.resume', {time:formatDuration(resume.position)}) : t(watchedVideos > 0 && nextVideo?.video ? 'tvTube.continueWatching' : 'streaming.watch')}</Link></Button>}
          <Button asChild variant="outline" className="border-white/30 bg-black/50 text-white hover:bg-white hover:text-black"><Link {...returnLink}><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t(returnLabel)}</Link></Button>
        </>}
      >
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-200">
          <span>{playlist.author?.username ? t('playlistDetails.byAuthor', { author: playlist.author.display_name || playlist.author.username }) : t('playlistDetails.anonymousAuthor')}</span>
          <span>{t('tvTube.videoCount', { count: playlist.video_count ?? totalVideos })}</span>
          {!!playlist.total_duration_seconds && <span>{formatDuration(playlist.total_duration_seconds)}</span>}
        </div>
      </MediaBillboard>}
      <div className="container min-w-0 space-y-5 py-5 md:py-8">
        {!isTv && <>
          <Button asChild variant="ghost" className="min-h-11 px-0 text-muted-foreground hover:text-foreground">
            <Link {...returnLink}><ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />{t(returnLabel)}</Link>
          </Button>
          <PlaylistDetailsHeader playlist={playlist} thumbnail={playlistThumbnail} actions={isCasual && firstVideo ? <Button asChild><Link to={playlistVideoRoute(firstVideo, playlist.id, resume?.position)} state={origin}><Play className="h-4 w-4 fill-current" aria-hidden="true" />{resume ? t('watchHistory.resume', {time:formatDuration(resume.position)}) : t('playlistDetails.watchCollection')}</Link></Button> : undefined} />
        </>}
        {playlist.is_public && <div className="flex flex-wrap gap-2"><ShareLinkButton title={playlist.name} path={`/playlists/${playlist.id}`} image={artwork.src} description={playlist.description || undefined} /></div>}
        {isTv && !isFilmCollection && <TvSeasonNavigation playlist={playlist} />}
        <CollectionCommunity playlist={playlist} isAuthor={isAuthor} canEdit={canEdit} />

        {(!isCasual || isTv) && totalVideos > 0 && (
          <section className="rounded-lg border border-border/60 bg-card p-4 sm:p-5" aria-label={t('playlistDetails.yourProgress')}>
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
                    <Button asChild><Link to={playlistVideoRoute(nextPlayable, playlist.id, resume?.position)} state={origin}><Play className="mr-2 h-4 w-4" aria-hidden="true" />{resume ? t('watchHistory.resume', {time:formatDuration(resume.position)}) : t(isTv ? (watchedVideos > 0 ? 'tvTube.continueWatching' : 'tvTube.startWatching') : (watchedVideos > 0 ? 'playlistDetails.continueLearning' : 'playlistDetails.startLearning'))}</Link></Button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {canEdit && <div className="flex flex-wrap gap-2 rounded-lg border border-border/30 bg-card p-3 [&_button]:min-h-11 [&_button]:whitespace-normal">
          {canEdit && (
            <>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => navigate(`/playlists/${playlist.id}/edit`)}>
                <Edit className="w-4 h-4" /> {t('playlistDetails.editPlaylist')}
              </Button>
              
              {!videosLoading && !videosError && playlistVideos && <AddVideoDialog key={playlist.id} playlistId={playlist.id} existingVideos={playlistVideos} />}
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

        <div className="border-t border-border/30 pt-5">
          <h2 className="text-2xl font-black normal-case tracking-normal">{t('playlistDetails.videosInPlaylist')}</h2>
        </div>

        {videosLoading ? <CatalogLoading variant="video" /> : videosError ? (
          <CatalogState kind="error" title={t('playlistDetails.videosLoadErrorTitle')} description={t('playlistDetails.videosLoadErrorDescription')} action={<Button onClick={() => void refetchVideos()}>{t('videos.retry')}</Button>} />
        ) : playlistVideos && playlistVideos.length > 0 ? (
          isCasual && !manage ? <CollectionBrowser key={playlist.id} playlistId={playlist.id} videos={playlistVideos} resumeEntries={resumeEntries} /> : <SortableVideoList
            key={playlist.id}
            playlistId={playlist.id}
            videos={playlistVideos}
            progress={playlistProgress || []}
            progressAvailable={!progressLoading && !progressError}
            canEdit={canEdit}
            isOrdered={playlist.is_ordered}
          />
        ) : (
          <CatalogState kind="empty" icon={ListVideo} title={t('playlistDetails.noVideosTitle')} description={t(isCasual ? 'playlistDetails.emptyCollection' : 'playlistDetails.noVideosDescription')} />
        )}
        {isCasual && playlist.is_public && <RelatedCollections playlist={playlist} />}
      </div>
    </MainLayout>
  );
};

export default PlaylistDetails;
