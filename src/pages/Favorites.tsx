import { Link, Navigate } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase/PageHero';
import { VideoCard } from '@/components/video/VideoCard';
import { useAuth } from '@/features/auth/useAuth';
import { useFavorites } from '@/features/favorites/queries/useFavorites';
import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { CatalogState } from '@/components/showcase/CatalogState';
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
          <CatalogLoading variant="video" />
        ) : favorites.isError && !videos.length ? (
          <CatalogState kind="error" title={t('favorites.loadingErrorTitle')} description={t('favorites.loadingErrorDescription')} action={<Button onClick={() => void favorites.refetch()}>{t('common.retry')}</Button>} />
        ) : videos.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {videos.map(video => <VideoCard key={video.id} video={video} variant="default" />)}
          </div>
        ) : (
          <CatalogState kind="empty" icon={Heart} title={t('favorites.noFavoritesTitle')} description={t('favorites.noFavoritesDescription')} action={<Button asChild><Link to="/videos">{t('favorites.exploreVideos')}</Link></Button>} />
        )}
      </div>
    </MainLayout>
  );
}
