import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { VideoCard } from '@/components/video/VideoCard';
import { AutoCarousel } from '@/components/showcase/AutoCarousel';
import { CarouselItem } from '@/components/ui/carousel';
import { SectionHeader } from '@/components/showcase/SectionHeader';
import { useAuth } from '@/features/auth/useAuth';
import { useFavorites } from '@/features/favorites/queries/useFavorites';
import { useVideos, useCategoryVideoSamples } from '@/features/videos/queries/useVideos';
import { favoriteCategoryIds, favoriteCreatorNames, personalPicks, type DiscoveryMode } from '../personalDiscovery';
import { useFavoriteCreatorSamples } from '../queries/useFavoriteCreatorSamples';
import { useFavoriteTopics } from '../queries/useFavoriteTopics';
import { catalogChannelRoute, catalogTopicRoute } from '@/features/videos/catalogFilters';

export function PersonalDiscovery() {
  const {user,loading} = useAuth();
  return !loading && user ? <PersonalDiscoveryPanel key={user.id} /> : null;
}

function PersonalDiscoveryPanel() {
  const {t} = useTranslation();
  const [enabled,setEnabled] = useState(false);
  const [mode,setMode] = useState<DiscoveryMode>('mixed');
  const favorites = useFavorites(enabled);
  const creators = enabled ? favoriteCreatorNames(favorites.data ?? []) : [];
  const categories = enabled && mode !== 'creators' ? favoriteCategoryIds(favorites.data ?? []) : [];
  const categorySamples = useCategoryVideoSamples(categories,18);
  const creatorSamples = useFavoriteCreatorSamples(mode === 'discover' ? [] : creators);
  const topicEnabled = enabled && mode !== 'creators';
  const favoriteTopics = useFavoriteTopics(topicEnabled ? (favorites.data ?? []).map(favorite => favorite.video_id) : [], topicEnabled);
  const topics = topicEnabled ? favoriteTopics.data ?? [] : [];
  const topicSamples = useVideos({ semanticTags: topics, limit: 18, projection: 'card', enabled: topicEnabled && topics.length > 0 });
  const samples = [...creatorSamples, ...(topics.length ? [topicSamples] : []), ...categorySamples];
  const picks = personalPicks(favorites.data ?? [],samples.map(query=>query.data ?? []), 6, mode);
  const loading = favorites.isLoading || (topicEnabled && favoriteTopics.isLoading) || samples.some(query=>query.isLoading);
  const failed = favorites.isError || (!picks.length && ((topicEnabled && favoriteTopics.isError) || samples.some(query=>query.isError)));
  return <section aria-label={t('videos.personalDiscovery.title')} className="border-b-2 border-border py-6 md:py-8"><div className="container space-y-4">
    <SectionHeader compact className="mb-0" title={t('videos.personalDiscovery.title')} description={t('videos.personalDiscovery.description')} action={<Button variant="outline" aria-expanded={enabled} onClick={()=>setEnabled(value=>!value)}>{t(enabled?'videos.personalDiscovery.hide':'videos.personalDiscovery.show')}</Button>} />
    {enabled && !!favorites.data?.length && <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {(['mixed', 'creators', 'discover'] as const).map(option => (
          <Button key={option} size="sm" variant={mode===option?'default':'outline'} aria-pressed={mode===option}
            disabled={option==='creators' && !creators.length} className="min-h-11 whitespace-normal"
            onClick={()=>setMode(option)}>{t('videos.personalDiscovery.' + (option==='mixed'?'mix':option))}</Button>
        ))}
      </div>
      {mode==='discover' && <p className="text-sm text-muted-foreground">{t('videos.personalDiscovery.discoverDescription')}</p>}
      {mode!=='discover' && !!creators.length && <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-muted-foreground">{t('videos.personalDiscovery.fromCreators')}</span>{creators.map(name=><Link className="border border-border px-2 py-1 hover:underline focus-visible:ring-2 focus-visible:ring-ring" to={catalogChannelRoute(name)} key={name}>{name}</Link>)}</div>}
    </div>}
    {enabled && topics.length > 0 && <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-muted-foreground">{t('videos.personalDiscovery.fromTopics')}</span>{topics.map(tag=><Link className="border border-border px-2 py-1 hover:underline focus-visible:ring-2 focus-visible:ring-ring" to={catalogTopicRoute(tag)} key={tag}>{tag}</Link>)}</div>}
    {enabled && (loading ? <Skeleton className="h-32 w-full" /> : failed ? <div role="alert" className="flex flex-wrap items-center gap-2"><span>{t('videos.personalDiscovery.error')}</span><Button size="sm" variant="outline" onClick={()=>{void favorites.refetch(); if (topicEnabled && favoriteTopics.isError && favorites.data?.length) void favoriteTopics.refetch(); samples.forEach(query=>void query.refetch());}}>{t('videos.retry')}</Button></div> : !favorites.data?.length ? <p className="text-sm text-muted-foreground">{t('videos.personalDiscovery.noFavorites')} <Link className="underline" to="/videos">{t('videos.communityPicks.explore')}</Link></p> : !picks.length ? <p role="status" className="text-sm text-muted-foreground">{t(mode==='discover'?'videos.personalDiscovery.discoverEmpty':'videos.personalDiscovery.empty')} {mode==='discover' && <Link className="underline" to="/videos">{t('videos.communityPicks.explore')}</Link>}</p> : <AutoCarousel title={t('videos.personalDiscovery.title')} itemCount={picks.length} intervalMs={7200}>{picks.map(video=><CarouselItem key={video.id} className="basis-[84%] sm:basis-1/2 lg:basis-1/3"><VideoCard video={video} showDetails={false}/></CarouselItem>)}</AutoCarousel>)}
  </div></section>;
}
