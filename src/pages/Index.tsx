import { ArrowRight, Send, Shuffle, BookOpen } from 'lucide-react';
import { lazy, Suspense, useMemo } from 'react';
import { DeferredSection } from '@/components/layout/DeferredSection';
import { useTranslation } from 'react-i18next';
import { collectionThemes, collectionThemeRoute } from '@/features/playlists/collectionFilters';
import { Link, useNavigate } from 'react-router-dom';
import type { HomeHeroVideo } from '@/entities/home/home.types';
import type { VideoWithCategory } from '@/entities/video/video.types';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MainLayout } from '@/components/layout/MainLayout';
import { CategorySwatchCard, PageHero, SectionHeader, VideoCarouselRail, VideoShowcaseCard } from '@/components/showcase';
import { useHomeDiscovery } from '@/features/home/useHomeExhibition';
import { useCategories } from '@/features/categories/queries/useCategories';
import { useCategoryVideoSamples, useRecentVideos, useVideos } from '@/features/videos/queries/useVideos';
import { categoryRoute, leisureCategorySlugs, mixDiscoveryVideos, orderDiscoveryCategories, surpriseVideo, discoverCreators, isDiscoveryVideo } from '@/features/home/discovery';
import { PlaylistCard } from '@/components/playlist/PlaylistCard';
import { AutoCarousel } from '@/components/showcase/AutoCarousel';
import { CarouselItem } from '@/components/ui/carousel';
import { usePlaylists } from '@/features/playlists/queries/usePlaylists';
import { catalogChannelRoute } from '@/features/videos/catalogFilters';
import { ChaosDiscovery } from '@/features/videos/components/ChaosDiscovery';
import { getVideoRoute } from '@/entities/video/video.routes';

const PersonalDiscovery = lazy(() => import('@/features/home/components/PersonalDiscovery').then(module => ({default:module.PersonalDiscovery})));
const CommunityHighlights = lazy(() => import('@/features/reactions/components/CommunityHighlights').then(module => ({default:module.CommunityHighlights})));

function toShowcase(video: VideoWithCategory): HomeHeroVideo {
  const original = video.title?.trim();
  return {
    id: video.id, slug: video.slug, youtube_id: video.youtube_id,
    title: original && original !== video.youtube_id ? original : video.enrichment?.optimized_title?.trim() || original || video.youtube_id,
    channel_name: video.channel_name ?? '', thumbnail_url: video.thumbnail_url ?? '',
    language: video.language ?? '', duration_seconds: video.duration_seconds,
    view_count: video.view_count, favorites_count: video.favorites_count, playlist_add_count: video.playlist_add_count,
    category_name: video.category?.name ?? null, category_slug: video.category?.slug ?? null, category_color: video.category?.color ?? null,
    summary: video.enrichment?.short_summary ?? null, semantic_tags: video.enrichment?.semantic_tags ?? null,
  };
}

export default function Index() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: home, isLoading: homeLoading } = useHomeDiscovery();
  const { data: categories, isLoading: categoryLoading } = useCategories();
  const allCategories = useMemo(() => {
    const byId = new Map((home?.categories ?? []).map((category) => [category.id, category]));
    for (const category of categories ?? []) {
      if (!byId.has(category.id)) byId.set(category.id, {...category, icon: category.icon ?? 'folder', color: category.color ?? '#efff00', video_count: -1});
    }
    return orderDiscoveryCategories([...byId.values()]);
  }, [categories, home?.categories]);
  const memeIds = allCategories.filter((category) => category.slug === 'memes-iconicos').map((category) => category.id);
  const leisureIds = allCategories.filter((category) => leisureCategorySlugs.includes(category.slug)).map((category) => category.id);
  const memes = useVideos({ categoryIds: memeIds, limit: 12, projection:'card', enabled: memeIds.length > 0 });
  const leisure = useCategoryVideoSamples(leisureIds, 6);
  const recent = useRecentVideos(16);
  const memeVideos = (memes.data ?? []).filter(isDiscoveryVideo).map(toShowcase);
  const leisureVideos = mixDiscoveryVideos(leisure.flatMap((query) => (query.data ?? []).filter(isDiscoveryVideo).map(toShowcase)));
  const recentVideos = (recent.data ?? []).filter(isDiscoveryVideo).map(toShowcase);
  const curated = (home?.hero_videos ?? []).filter(isDiscoveryVideo);
  const discoveries = mixDiscoveryVideos([...memeVideos, ...leisureVideos, ...curated, ...recentVideos], 16);
  // Use curated data first, rather than swapping the visible hero as category samples arrive.
  const hero = curated.find(video => video.category_slug === 'memes-iconicos' || leisureCategorySlugs.includes(video.category_slug ?? ''))
    ?? curated[0]
    ?? (!homeLoading ? (recentVideos[0] ?? (recent.isLoading ? undefined : discoveries[0])) : undefined);
  const heroLoading = homeLoading || recent.isLoading || categoryLoading || (memeIds.length > 0 && memes.isLoading) || leisure.some(query => query.isLoading);
  const { data: collections = [], isLoading: collectionsLoading, isError: collectionsError, refetch: refetchCollections } = usePlaylists({ isPublic: true, onlyCollections: true, onlyWithVideos: true, limit: 8 });
  const creators = discoverCreators([...memeVideos, ...leisureVideos, ...discoveries], 8);
  const surprise = () => {
    const choice = surpriseVideo(discoveries, hero?.id);
    if (choice) navigate(getVideoRoute(choice));
  };

  return <MainLayout>
    <PageHero compact animateEntrance title={t('homeExhibition.casual.title')} description={t('homeExhibition.casual.description')}
      actions={<div className="flex flex-wrap gap-2">
        <Button size="lg" onClick={() => navigate('/videos')}>{t('homeExhibition.casual.explore')}<ArrowRight className="h-4 w-4" /></Button>
        <Button size="lg" variant="outline" disabled={!discoveries.length} onClick={surprise}><Shuffle className="h-4 w-4" />{t('homeExhibition.casual.surprise')}</Button>
      </div>}
      aside={<div data-lab-region="home-feature" className="min-w-0">{hero ? <VideoShowcaseCard video={hero} variant="feature" className="shadow-[8px_8px_0_hsl(var(--primary))]" /> : <div className="border-2 border-border bg-card">
        {heroLoading ? <><Skeleton className="aspect-[16/10] w-full" /><div className="min-h-56 space-y-3 p-4" aria-hidden="true"><Skeleton className="h-5 w-1/3" /><Skeleton className="h-12 w-full" /><Skeleton className="h-10 w-5/6" /><Skeleton className="h-5 w-2/3" /></div></> : <><div className="flex aspect-[16/10] items-center justify-center bg-muted p-6 text-center text-sm text-muted-foreground">{t('homeExhibition.editorial.emptyVideos')}</div><div className="flex min-h-56 items-center justify-center p-4"><Button asChild variant="outline"><Link to="/videos">{t('homeExhibition.casual.explore')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></Button></div></>}
      </div>}</div>}
    />
    <div className="container py-4"><ChaosDiscovery /></div>
    <section data-lab-region="home-categories" className="border-b-2 border-border py-6">
      <div className="container">
        <SectionHeader compact title={t('homeExhibition.casual.categories')} description={t('homeExhibition.casual.categoryDescription')} />
        {categoryLoading && !allCategories.length ? <Skeleton className="h-20 w-full" /> : <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {allCategories.map((category) => <CategorySwatchCard key={category.id} category={category} editorial className="min-h-32 p-3" />)}
        </div>}
        <Link to="/videos" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold hover:underline">{t('homeExhibition.casual.explore')}<ArrowRight className="h-4 w-4" /></Link>
      </div>
    </section>
    <section className="border-b-2 border-border py-6" aria-labelledby="home-collections-title">
      <div className="container space-y-4">
        <SectionHeader compact id="home-collections-title" className="mb-0" title={t('homeExhibition.casual.collections')} description={t('homeExhibition.casual.collectionsDescription')} action={<Button asChild variant="outline"><Link to="/playlists?type=collection">{t('homeExhibition.playlists.browseCollections')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></Button>} />
        <div className="flex flex-wrap gap-2" aria-label={t('homeExhibition.playlists.themes.title')}>{collectionThemes.map(theme=><Button key={theme} asChild size="sm" variant="outline"><Link to={collectionThemeRoute(theme)}>{t('homeExhibition.playlists.themes.'+theme)}</Link></Button>)}</div>
        {collectionsLoading ? <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({length:4},(_,i)=><Skeleton key={i} className="aspect-[4/3] w-full" />)}</div> :
          collectionsError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm"><span>{t('playlists.loadingErrorDescription')}</span><Button variant="outline" size="sm" onClick={()=>void refetchCollections()}>{t('homeExhibition.playlists.retryCollections')}</Button></div> :
          collections.length ? <AutoCarousel title={t('homeExhibition.casual.collections')} itemCount={collections.length} intervalMs={6500}>{collections.map(playlist=><CarouselItem key={playlist.id} className="basis-[76%] sm:basis-1/2 md:basis-1/3 xl:basis-1/4"><div className="h-full [&>a]:h-full"><PlaylistCard playlist={playlist} compact /></div></CarouselItem>)}</AutoCarousel> :
          <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-card p-4"><p role="status" className="text-sm text-muted-foreground">{t('homeExhibition.editorial.emptyCollections')}</p><Button asChild variant="outline" size="sm"><Link to="/videos">{t('homeExhibition.casual.explore')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></Button></div>}
      </div>
    </section>
    {memeIds.length > 0 && (memeVideos.length > 0 || memes.isLoading || memes.isError) && <VideoCarouselRail title={t('homeExhibition.casual.memes')} description={t('homeExhibition.casual.memesDescription')} videos={memeVideos} isLoading={memes.isLoading} emptyMessage={t('homeExhibition.editorial.emptyVideos')} actionLabel={t('homeExhibition.actions.viewAllVideos')} onAction={() => navigate(categoryRoute(memeIds))} variant="dark" intervalMs={4200} />}
    {leisureIds.length > 0 && (leisureVideos.length > 0 || leisure.some((query) => query.isLoading || query.isError)) && <VideoCarouselRail title={t('homeExhibition.casual.leisure')} description={t('homeExhibition.casual.leisureDescription')} videos={leisureVideos} isLoading={!leisureVideos.length && leisure.some((query) => query.isLoading)} emptyMessage={t('homeExhibition.editorial.emptyVideos')} actionLabel={t('homeExhibition.actions.viewAllVideos')} onAction={() => navigate(categoryRoute(leisureIds))} intervalMs={5200} />}
    <VideoCarouselRail title={t('homeExhibition.casual.discover')} description={t('homeExhibition.casual.discoverDescription')} videos={discoveries} isLoading={!discoveries.length && (recent.isLoading || homeLoading)} emptyMessage={t('homeExhibition.editorial.emptyVideos')} actionLabel={t('homeExhibition.casual.explore')} onAction={() => navigate('/videos')} intervalMs={5700} />
    <DeferredSection><Suspense fallback={<Skeleton className="container h-32" />}><PersonalDiscovery /><CommunityHighlights /></Suspense></DeferredSection>
    {creators.length > 0 && <section className="border-b-2 border-border py-8"><div className="container"><SectionHeader compact title={t('homeExhibition.casual.creators')} description={t('homeExhibition.casual.creatorsDescription')} /><div className="grid grid-cols-2 gap-3 md:grid-cols-4">{creators.map(({ name, video }) => <Link key={name} to={catalogChannelRoute(name)} className="group border border-border bg-card p-3 hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"><span className="block font-bold break-words group-hover:underline">{name}</span><span className="mt-1 block text-xs text-muted-foreground line-clamp-2">{video.title}</span></Link>)}</div></div></section>}
    <section className="py-8"><div className="container grid gap-4 md:grid-cols-2">
      <div className="border-2 border-border bg-card p-4 space-y-3 sm:p-5"><BookOpen className="h-6 w-6" /><h2 className="text-xl font-bold">{t('homeExhibition.casual.study')}</h2><p className="text-sm text-muted-foreground">{t('homeExhibition.casual.studyDescription')}</p><Button variant="outline" asChild><Link to="/playlists">{t('homeExhibition.actions.viewAllPlaylists')}</Link></Button> <Button variant="ghost" asChild><Link to="/facodi">FACODI</Link></Button></div>
      <div className="border-2 border-border bg-card p-4 space-y-3 sm:p-5"><Send className="h-6 w-6" /><h2 className="text-xl font-bold">{t('homeExhibition.casual.submit')}</h2><p className="text-sm text-muted-foreground">{t('homeExhibition.casual.submitDescription')}</p><Button asChild><Link to="/submit">{t('homeExhibition.hero.secondaryCta')}</Link></Button></div>
    </div></section>
  </MainLayout>;
}
