import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bookmark, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { LazyImage } from '@/shared/components/LazyImage';
import { useAuth } from '@/features/auth/useAuth';
import { usePlaylists } from '../queries/usePlaylists';
import { useRecentTvCollections } from '../queries/usePlaylistProgress';
import { tvArtwork } from '@/entities/playlist/tvTube';

export function TvPersonalShelves() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const following = usePlaylists({ tvTube: true, isPublic: true, onlyCollections: true, onlyWithVideos: true, filter: 'following', enabled: !loading && !!user?.id });
  const recent = useRecentTvCollections();
  if (loading) return null;
  if (!user) return <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-900 p-4">
    <div><h2 className="text-lg font-bold">{t('tvTube.myTv')}</h2><p className="text-sm text-zinc-300">{t('tvTube.signInHint')}</p></div>
    <Button asChild variant="secondary"><Link to="/auth">{t('header.login')}</Link></Button>
  </section>;
  return <div className="space-y-8">
    <section className="space-y-3" aria-label={t('tvTube.continueWatching')}>
      <h2 className="flex items-center gap-2 text-xl font-bold sm:text-2xl"><Play className="h-5 w-5" aria-hidden="true" />{t('tvTube.continueWatching')}</h2>
      <p className="text-sm text-zinc-300">{t('tvTube.progressHint')}</p>
      {recent.isLoading ? <Skeleton className="h-24 w-full bg-zinc-800" /> : recent.isError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-zinc-300">{t('tvTube.progressError')}<Button variant="secondary" size="sm" onClick={() => void recent.refetch()}>{t('tvTube.retry')}</Button></div>
        : !recent.data?.length ? <p className="text-sm text-zinc-400">{t('tvTube.progressEmpty')}</p>
        : <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2" role="region" aria-label={t('tvTube.continueWatching')} tabIndex={0}>{recent.data.map(({playlist,watched,total}) => (
          <Link key={playlist.id} to={'/playlists/' + playlist.id} className="group w-64 shrink-0 snap-start overflow-hidden rounded-xl border border-white/10 bg-zinc-900 focus-visible:ring-2 focus-visible:ring-white sm:w-72">
            <div className="relative aspect-video overflow-hidden bg-zinc-800"><LazyImage src={playlist.preview_video_thumbnail_url ?? playlist.thumbnail_url ?? '/placeholder.svg'} fallbackSrc="/placeholder.svg" alt="" /><div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/70"><div className="h-full bg-white" style={{width: Math.min(100, 100 * watched / total) + '%'}} /></div></div>
            <div className="space-y-1 p-3"><h3 className="line-clamp-2 font-semibold">{playlist.name}</h3><p className="text-xs text-zinc-300">{t('tvTube.watchedCount', {watched,total})}</p><p className="text-sm font-bold">{t(watched === total ? 'tvTube.rewatch' : 'tvTube.openProgress')}</p></div>
          </Link>))}</div>}
    </section>
    <section className="space-y-3" aria-label={t('tvTube.myTv')}>
      <h2 className="flex items-center gap-2 text-xl font-bold sm:text-2xl"><Bookmark className="h-5 w-5" aria-hidden="true" />{t('tvTube.myTv')}</h2>
      <p className="text-sm text-zinc-300">{t('tvTube.followHint')}</p>
      {following.isLoading ? <Skeleton className="h-24 w-full bg-zinc-800" /> : following.isError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-zinc-300">{t('tvTube.loadError')}<Button variant="secondary" size="sm" onClick={() => void following.refetch()}>{t('tvTube.retry')}</Button></div>
        : !following.data?.length ? <p className="text-sm text-zinc-400">{t('tvTube.followEmpty')}</p>
        : <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2" role="region" aria-label={t('tvTube.myTv')} tabIndex={0}>{following.data.map(item => {
          const artwork = tvArtwork(item, item.thumbnail_url || item.preview_video_thumbnail_url || '/placeholder.svg');
          return (
            <Link key={item.id} to={'/playlists/' + item.id} className="group w-36 shrink-0 snap-start space-y-2 focus-visible:ring-2 focus-visible:ring-white sm:w-44">
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-white/10 bg-zinc-900">
                <LazyImage src={artwork.src ?? '/placeholder.svg'} fallbackSrc={artwork.fallbackSrc ?? '/placeholder.svg'} referrerPolicy="no-referrer" alt="" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent" />
                <h3 className="absolute inset-x-0 bottom-0 line-clamp-4 p-3 text-sm font-bold text-white">{item.name}</h3>
              </div>
            </Link>
          );
        })}</div>}
    </section>
  </div>;
}
