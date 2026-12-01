import { Link, Navigate } from 'react-router-dom';
import { Heart, HeartCrack } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase/PageHero';
import { VideoCard } from '@/components/video/VideoCard';
import { useAuth } from '@/features/auth/useAuth';
import { useFavorites } from '@/features/favorites/queries/useFavorites';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

export default function Favorites() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const favorites = useFavorites();
  const videos = (favorites.data ?? []).flatMap(favorite => favorite.video ? [favorite.video] : []);

  if (!loading && !user) return <Navigate to="/auth" replace state={{ fromFavorites: true }} />;

  return (
    <MainLayout>
      <PageHero compact className="border-b border-border/15" title={t('favorites.title')} description={t('favorites.description')} />
      <div className="container py-5 sm:py-7">
        {loading || favorites.isLoading ? (
          <div role="status" aria-label={t('common.loading')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="aspect-video rounded-lg" />)}
          </div>
        ) : favorites.isError && !videos.length ? (
          <div role="alert" className="space-y-3 rounded-lg border border-border/20 bg-card p-5 text-center sm:p-8">
            <HeartCrack className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-xl">{t('favorites.loadingErrorTitle')}</h2>
            <p className="text-muted-foreground">{t('favorites.loadingErrorDescription')}</p>
            <Button onClick={() => void favorites.refetch()}>{t('videos.retry')}</Button>
          </div>
        ) : videos.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {videos.map(video => <VideoCard key={video.id} video={video} variant="default" />)}
          </div>
        ) : (
          <div className="space-y-3 rounded-lg border border-border/20 bg-card p-5 text-center sm:p-8">
            <Heart className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-xl">{t('favorites.noFavoritesTitle')}</h2>
            <p className="text-muted-foreground">{t('favorites.noFavoritesDescription')}</p>
            <Button asChild><Link to="/videos">{t('favorites.exploreVideos')}</Link></Button>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
