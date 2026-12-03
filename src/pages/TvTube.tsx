import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { CatalogState } from '@/components/showcase/CatalogState';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, ChevronDown, Film, LayoutList, Play, Search, Tv } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { ShareLinkButton } from '@/components/showcase/ShareLinkButton';
import { MediaBillboard } from '@/components/showcase/MediaBillboard';
import { AutoCarousel } from '@/components/showcase/AutoCarousel';
import { TvPoster } from '@/components/tv/TvPoster';
import { Button } from '@/components/ui/button';
import { CarouselItem } from '@/components/ui/carousel';
import { Input } from '@/components/ui/input';
import { useMetaTags } from '@/shared/hooks/useMetaTags';
import { readFilmTheme, type FilmTheme } from '@/features/playlists/filmCatalog';
import { TvFilmCatalog } from '@/features/playlists/components/TvFilmCatalog';
import { TvPersonalShelves } from '@/features/playlists/components/TvPersonalShelves';
import { usePlaylists } from '@/features/playlists/queries/usePlaylists';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { availableTvGenres, groupTvCollections, isTvFilmCollection, readTvGenre, tvArtwork, tvFilmsRoute, tvProgramRoute, type TvGenre } from '@/entities/playlist/tvTube';

const tvRoute = '/tv-tube';

function PosterRail({ title, items, action }: {
  title: string;
  items: Playlist[];
  action?: ReactNode;
}) {
  return (
    <section>
      <AutoCarousel
        title={title}
        itemCount={items.length}
        dark
        intervalMs={7000}
        heading={<div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1"><h2 className="break-words text-lg leading-tight sm:text-2xl">{title}</h2>{action}</div>}
      >
        {items.map(item => (
          <CarouselItem key={item.id} className="basis-[44%] sm:basis-[29%] md:basis-[23%] lg:basis-[19%] xl:basis-[16%]">
            <TvPoster item={item} />
          </CarouselItem>
        ))}
      </AutoCarousel>
    </section>
  );
}

export default function TvTube() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const showFilms = params.get('view') === 'films';
  const program = showFilms ? '' : params.get('program') ?? '';
  const search = params.get('q') ?? '';
  const genre = showFilms ? undefined : readTvGenre(params.get('genre'));
  const filmTheme = showFilms ? readFilmTheme(params.get('filmTheme')) : undefined;
  const hasSearch = Boolean(search.trim());
  const hasFilter = hasSearch || Boolean(genre);
  const locationKey = showFilms ? tvFilmsRoute : program;
  const previousLocation = useRef(locationKey);
  const searchInput = useRef<HTMLInputElement>(null);
  const query = usePlaylists({ tvTube: true, isPublic: true, onlyCollections: true, onlyWithVideos: true });
  const filmCollections = useMemo(() => groupTvCollections((query.data ?? []).filter(isTvFilmCollection)).flatMap(group => group.entries), [query.data]);
  // Explicit program links created before the films tab still resolve to their collection.
  const programmeCollections = useMemo(() => (query.data ?? []).filter(item => program || !isTvFilmCollection(item)), [query.data, program]);
  const allGroups = useMemo(() => groupTvCollections(programmeCollections), [programmeCollections]);
  const programs = useMemo(() => {
    const collator = new Intl.Collator(i18n.resolvedLanguage, { numeric: true, sensitivity: 'base' });
    return allGroups.map(group => group.series).sort((a, b) => collator.compare(a, b));
  }, [allGroups, i18n.resolvedLanguage]);
  const programGroup = allGroups.find(group => group.series === program);
  const genreFacets = useMemo(() => availableTvGenres(program ? (programGroup?.entries ?? []) : programmeCollections), [program, programGroup, programmeCollections]);
  const filteredGroups = useMemo(() => groupTvCollections(programmeCollections, search, genre).filter(group => !program || group.series === program), [programmeCollections, search, genre, program]);
  const featuredGroup = hasFilter ? filteredGroups[0] : program ? programGroup : allGroups[0];
  const featured = featuredGroup?.entries[0];
  const matches = hasFilter || program ? filteredGroups.flatMap(group => group.entries) : [];
  const standalone = allGroups.filter(group => group.entries.length === 1).flatMap(group => group.entries);
  const nostalgia = useMemo(() => groupTvCollections(programmeCollections, '', 'nostalgia').flatMap(group => group.entries), [programmeCollections]);
  useMetaTags({
    title: showFilms ? `${t('tvTube.films')} | TV Tube | Tube O2` : programGroup ? `${programGroup.series} | TV Tube | Tube O2` : 'TV Tube | Tube O2',
    description: t(showFilms ? 'tvTube.filmsDescription' : 'tvTube.description'),
    url: `https://open2.tech${showFilms ? tvFilmsRoute : programGroup ? tvProgramRoute(programGroup.series) : tvRoute}`,
  });

  useEffect(() => {
    if (previousLocation.current === locationKey) return;
    previousLocation.current = locationKey;
    window.scrollTo(0, 0);
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [locationKey]);

  function setSearch(value: string) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set('q', value);
      else next.delete('q');
      return next;
    }, { replace: true, preventScrollReset: true });
  }

  function setFilmTheme(value?: FilmTheme) {
    setParams(previous=>{
      const next=new URLSearchParams(previous);
      if(value) next.set('filmTheme',value);
      else next.delete('filmTheme');
      return next;
    },{preventScrollReset:true});
  }
  function clearFilmFilters() {
    setParams(previous=>{
      const next=new URLSearchParams(previous);
      next.delete('filmTheme');
      next.delete('q');
      return next;
    },{replace:true,preventScrollReset:true});
  }
  function setGenre(value?: TvGenre) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set('genre', value);
      else next.delete('genre');
      return next;
    }, { preventScrollReset: true });
  }

  function clearFilters() {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      next.delete('q');
      next.delete('genre');
      return next;
    }, { replace: true, preventScrollReset: true });
    searchInput.current?.focus();
  }

  const showEmpty = !query.isLoading && !query.isError && (hasFilter || program ? !matches.length : !allGroups.length);
  const hero = featured ? tvArtwork(featured, featured.preview_video_thumbnail_url || featured.thumbnail_url || undefined) : undefined;

  return (
    <MainLayout>
      <div className="min-w-0 bg-zinc-950 text-white">
        <nav aria-label="TV Tube" className="border-b border-white/15 bg-zinc-950">
          <div className="container flex flex-wrap items-center gap-2 py-2">
            <Button asChild variant={showFilms ? 'ghost' : 'default'} className={showFilms ? 'min-h-11 text-white hover:bg-white/15 hover:text-white' : 'min-h-11'}>
              <Link to={tvRoute} aria-current={showFilms ? undefined : 'page'}><Tv className="h-4 w-4" aria-hidden="true" />{t('tvTube.programmes')}</Link>
            </Button>
            <Button asChild variant={showFilms ? 'default' : 'ghost'} className={showFilms ? 'min-h-11' : 'min-h-11 text-white hover:bg-white/15 hover:text-white'}>
              <Link to={tvFilmsRoute} aria-current={showFilms ? 'page' : undefined}><Film className="h-4 w-4" aria-hidden="true" />{t('tvTube.films')}</Link>
            </Button>
            <ShareLinkButton title={showFilms ? t('tvTube.films') : programGroup?.series || 'TV Tube'} image={programGroup ? hero?.src : undefined} description={programGroup ? featured?.description || undefined : t(showFilms ? 'tvTube.filmsDescription' : 'tvTube.description')} path={showFilms ? tvFilmsRoute : programGroup ? tvProgramRoute(programGroup.series) : tvRoute} className="ml-auto min-h-11 border-white/30 bg-black/50 text-white hover:bg-white hover:text-black" />
          </div>
        </nav>
        {showFilms ? (
          <TvFilmCatalog collections={filmCollections} loading={query.isLoading} failed={query.isError}
            retryCollections={() => void query.refetch()} search={search} onSearch={setSearch} theme={filmTheme} onTheme={setFilmTheme} onClear={clearFilmFilters} />
        ) : <>
        <div data-lab-region="tv-feature">
        <MediaBillboard
          stableHomeLayout
          kicker={featured ? `TV Tube · ${t(program ? 'tvTube.firstCollection' : 'tvTube.featured')}` : 'TV Tube'}
          title={programGroup?.series || featured?.name || t('tvTube.title')}
          description={featured?.description || t(programGroup ? 'tvTube.programDescription' : 'tvTube.description')}
          image={hero?.src}
          imageFallback={hero?.fallbackSrc}
          className="[&_p]:line-clamp-3"
          actions={<>
            {featured ? <Button asChild><Link to={`/playlists/${featured.id}`}><Play className="h-4 w-4 fill-current" aria-hidden="true" />{t('tvTube.watchCollection')}</Link></Button> : <Button disabled aria-hidden="true" className="invisible"><Play className="h-4 w-4" aria-hidden="true" />{t('tvTube.watchCollection')}</Button>}
            {!program && (featuredGroup ? <Button asChild variant="outline" className="border-white/30 bg-black/50 text-white hover:bg-white hover:text-black"><Link to={tvProgramRoute(featuredGroup.series)}>{t('tvTube.viewProgram')}</Link></Button> : <Button disabled aria-hidden="true" variant="outline" className="invisible">{t('tvTube.viewProgram')}</Button>)}
            {!program && <Button asChild variant="ghost" className="text-white hover:bg-white/15 hover:text-white"><a href="#tv-program-picker"><LayoutList className="h-4 w-4" aria-hidden="true" />{t('tvTube.browsePrograms')}</a></Button>}
          </>}
        >
          <p aria-hidden={!featured} className="text-xs font-medium text-zinc-200">{featured ? t('tvTube.videoCount', { count: featured.video_count ?? 0 }) : '\u00a0'}</p>
        </MediaBillboard>
        </div>

        <div className="container space-y-9 pb-14 pt-4 sm:pt-6">
          {program && <Link to={tvRoute} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-zinc-200 hover:text-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('tvTube.backToTv')}</Link>}
          <div data-lab-region="tv-filters" className="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <label htmlFor="tv-program-picker" className="mb-1.5 block text-sm font-bold text-zinc-200">{t('tvTube.browsePrograms')}</label>
                <div className="relative">
                  <select
                    id="tv-program-picker"
                    className="h-11 w-full scroll-mt-24 appearance-none rounded-md border border-white/20 bg-zinc-900 px-3 pr-9 text-base text-white [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    disabled={query.isLoading || !programs.length}
                    value={programGroup?.series ?? ''}
                    onChange={event => navigate(event.target.value ? tvProgramRoute(event.target.value) : tvRoute)}
                  >
                    <option value="">{t('tvTube.allPrograms')}</option>
                    {programs.map(series => <option key={series} value={series}>{series}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-zinc-300" aria-hidden="true" />
                </div>
              </div>
            <div className="relative min-w-0">
              <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-zinc-300" aria-hidden="true" />
              <Input ref={searchInput} type="search" value={search} onChange={event => setSearch(event.target.value)} aria-label={t('tvTube.search')} placeholder={t('tvTube.search')} className="h-11 rounded-md border-white/20 bg-zinc-900 pl-10 text-base text-white placeholder:text-zinc-300 focus-visible:ring-primary focus-visible:ring-offset-zinc-950" />
            </div>
            <Link to="/playlists?type=collection&theme=tvTube" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-zinc-200 hover:text-primary">{t('tvTube.allCollections')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>

          {(genreFacets.length > 0 || genre) && (
            <section data-lab-region="tv-genres" aria-label={t('tvTube.genres')} className="space-y-2">
              <h2 className="text-sm font-bold text-zinc-200">{t('tvTube.genres')}</h2>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant={!genre ? 'default' : 'outline'} aria-pressed={!genre} onClick={() => setGenre()} className={genre ? 'min-h-11 border-white/20 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white' : 'min-h-11'}>{t('tvTube.allGenres')}</Button>
                {genreFacets.map(facet => (
                  <Button key={facet.genre} type="button" size="sm" variant={genre === facet.genre ? 'default' : 'outline'} aria-pressed={genre === facet.genre} onClick={() => setGenre(genre === facet.genre ? undefined : facet.genre)} className={genre === facet.genre ? 'min-h-11' : 'min-h-11 border-white/20 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white'}>
                    {t('tvTube.genre.' + facet.genre)} <span className="ml-1 text-xs opacity-80">({facet.count})</span>
                  </Button>
                ))}
              </div>
            </section>
          )}
          {query.isLoading && <CatalogLoading variant="poster" tone="dark" />}
          {query.isError && <CatalogState tone="dark" kind="error" title={t('tvTube.loadError')}
            action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('tvTube.retry')}</Button>} />}
          {showEmpty && (
            <CatalogState tone="dark" kind={hasFilter ? 'filtered' : 'empty'} icon={Film}
              title={t(program && !programGroup ? 'tvTube.programNotFound' : hasFilter ? 'tvTube.noResults' : 'tvTube.empty')}
              action={program && !programGroup ? <Button asChild variant="secondary"><Link to={tvRoute}>{t('tvTube.backToTv')}</Link></Button>
                : hasFilter ? <Button variant="secondary" onClick={clearFilters}>{t(genre ? 'tvTube.clearFilters' : 'tvTube.clearSearch')}</Button> : undefined} />
          )}
          {!program && !hasFilter && !query.isError && <TvPersonalShelves />}
          {!program && !hasFilter && !query.isLoading && !query.isError && nostalgia.length > 0 && (
            <PosterRail title={t('tvTube.nostalgiaShelf')} items={nostalgia}
              action={<Button type="button" variant="ghost" className="min-h-11 text-zinc-200 hover:bg-white/15 hover:text-white" onClick={() => setGenre('nostalgia')}>{t('tvTube.showAllNostalgia')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>}
            />
          )}
          {!program && !hasFilter && allGroups.filter(group => group.entries.length > 1).map(group => (
            <PosterRail key={group.series} title={group.series} items={group.entries}
              action={<Link to={tvProgramRoute(group.series)} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-zinc-200 hover:text-primary">{t('tvTube.viewProgram')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
            />
          ))}
          {!program && !hasFilter && standalone.length > 0 && <PosterRail title={t('tvTube.moreShows')} items={standalone} />}
          {matches.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl">{t(hasFilter ? 'tvTube.searchResults' : 'tvTube.seasonsAndSpecials')}</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5 xl:grid-cols-6">
                {matches.map(item => <TvPoster key={item.id} item={item} />)}
              </div>
            </section>
          )}
          <p className="border-t border-white/15 pt-5 text-xs leading-relaxed text-zinc-300">{t('tvTube.disclaimer')}</p>
        </div>
        </>}
      </div>
    </MainLayout>
  );
}
