import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { VideoCard } from '@/components/video/VideoCard';
import { useAuth } from '@/features/auth/useAuth';
import { useFavorites } from '@/features/favorites/queries/useFavorites';
import { useCategoryVideoSamples } from '@/features/videos/queries/useVideos';
import { favoriteCategoryIds, personalPicks } from '../personalDiscovery';

export function PersonalDiscovery() {
  const {user,loading} = useAuth();
  return !loading && user ? <PersonalDiscoveryPanel key={user.id} /> : null;
}

function PersonalDiscoveryPanel() {
  const {t} = useTranslation();
  const [enabled,setEnabled] = useState(false);
  const favorites = useFavorites(enabled);
  const categories = enabled ? favoriteCategoryIds(favorites.data ?? []) : [];
  const samples = useCategoryVideoSamples(categories,18);
  const picks = personalPicks(favorites.data ?? [],samples.map(query=>query.data ?? []));
  const loading = favorites.isLoading || samples.some(query=>query.isLoading);
  const failed = favorites.isError || (!picks.length && samples.some(query=>query.isError));
  return <section aria-label={t('videos.personalDiscovery.title')} className="container py-8 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold">{t('videos.personalDiscovery.title')}</h2><p className="text-sm text-muted-foreground">{t('videos.personalDiscovery.description')}</p></div><Button variant="outline" aria-expanded={enabled} onClick={()=>setEnabled(value=>!value)}>{t(enabled?'videos.personalDiscovery.hide':'videos.personalDiscovery.show')}</Button></div>
    {enabled && (loading ? <Skeleton className="h-32 w-full" /> : failed ? <div role="alert" className="flex flex-wrap items-center gap-2"><span>{t('videos.personalDiscovery.error')}</span><Button size="sm" variant="outline" onClick={()=>{void favorites.refetch(); samples.forEach(query=>void query.refetch());}}>{t('videos.retry')}</Button></div> : !favorites.data?.length ? <p className="text-sm text-muted-foreground">{t('videos.personalDiscovery.noFavorites')} <Link className="underline" to="/videos">{t('videos.communityPicks.explore')}</Link></p> : !picks.length ? <p role="status" className="text-sm text-muted-foreground">{t('videos.personalDiscovery.empty')}</p> : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{picks.map(video=><VideoCard key={video.id} video={video} showDetails={false}/>)}</div>)}
  </section>;
}
