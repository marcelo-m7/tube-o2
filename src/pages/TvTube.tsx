import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { CatalogState } from '@/components/showcase/CatalogState';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import { availableTvGenres, availableTvCredits, readTvCredit, availableTvEditorialFacets, readTvYear, readTvCollectionFormat, groupTvCollections, isDiaTvCollection, isTvFilmCollection, readTvGenre, tvArtwork, tvDiaTvRoute, tvFilmsRoute, tvProgramRoute, tvShowsDirectoryRoute, TV_GRID_PAGE_SIZE, TV_HOME_RAIL_LIMIT, TV_RAIL_PREVIEW_LIMIT, type TvGenre } from '@/entities/playlist/tvTube';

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

function ProgressiveShowGrid({ title, items, seriesCount }: { title: string; items: Playlist[]; seriesCount: number }) {
  const { t } = useTranslation();
  const [limit, setLimit] = useState(TV_GRID_PAGE_SIZE);
  const visible = items.slice(0, limit);
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl">{title}</h2>
        <p className="text-sm text-zinc-300">{t('tvTube.catalogCount', { count: items.length, series: seriesCount })}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5 xl:grid-cols-6">
        {visible.map(item => <TvPoster key={item.id} item={item} />)}
      </div>
      {items.length > TV_GRID_PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <p className="text-sm tabular-nums text-zinc-300" aria-live="polite">{visible.length} / {items.length}</p>
          <Button type="button" variant="outline" disabled={visible.length >= items.length}
            className="min-h-11 border-white/30 bg-zinc-900 text-white hover:bg-white hover:text-black"
            onClick={() => setLimit(previous => previous + TV_GRID_PAGE_SIZE)}>{t('videos.loadMore')}</Button>
        </div>
      )}
    </section>
  );
}

export default function TvTube() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const showFilms = params.get('view') === 'films';
  const diaTv = !showFilms && params.get('universe') === 'diatv';
  const directory = !showFilms && (diaTv || params.get('browse') === 'all');
  const scopeRoute = diaTv ? tvDiaTvRoute : directory ? tvShowsDirectoryRoute : tvRoute;
  const program = showFilms ? '' : params.get('program') ?? '';
  const search = params.get('q') ?? '';
  const genre = showFilms ? undefined : readTvGenre(params.get('genre'));
  const filmTheme = showFilms ? readFilmTheme(params.get('filmTheme')) : undefined;
  const hasSearch = Boolean(search.trim());
  const year = showFilms ? undefined : readTvYear(params.get('year'));
  const format = showFilms ? undefined : readTvCollectionFormat(params.get('format'));
  const credit = showFilms ? undefined : readTvCredit(params.get('credit'));
  const hasEditorialFilter = Boolean(year || format || credit);
  const hasFilter = hasSearch || Boolean(genre) || hasEditorialFilter;
  const showGrid = hasFilter || Boolean(program) || directory;
  const home = !showGrid;
  const locationKey = showFilms ? tvFilmsRoute : `${scopeRoute}:${program}`;
  const previousLocation = useRef(locationKey);
  const searchInput = useRef<HTMLInputElement>(null);
  const query = usePlaylists({ tvTube: true, isPublic: true, onlyCollections: true, onlyWithVideos: true });
  const filmCollections = useMemo(() => groupTvCollections((query.data ?? []).filter(isTvFilmCollection)).flatMap(group => group.entries), [query.data]);
  // Explicit program links created before the films tab still resolve to their collection.
  const programmeCollections = useMemo(() => (query.data ?? []).filter(item => (program || !isTvFilmCollection(item)) && (!diaTv || isDiaTvCollection(item))), [query.data, program, diaTv]);
  const allGroups = useMemo(() => groupTvCollections(programmeCollections), [programmeCollections]);
  const programs = useMemo(() => {
    const collator = new Intl.Collator(i18n.resolvedLanguage, { numeric: true, sensitivity: 'base' });
    return allGroups.map(group => group.series).sort((a, b) => collator.compare(a, b));
  }, [allGroups, i18n.resolvedLanguage]);
  const programGroup = allGroups.find(group => group.series === program);
  const genreFacets = useMemo(() => availableTvGenres(program ? (programGroup?.entries ?? []) : programmeCollections), [program, programGroup, programmeCollections]);
  const editorialFacets = useMemo(() => availableTvEditorialFacets(program ? (programGroup?.entries ?? []) : programmeCollections), [program, programGroup, programmeCollections]);
  const credits = useMemo(() => availableTvCredits(program ? (programGroup?.entries ?? []) : programmeCollections), [program, programGroup, programmeCollections]);
  const filteredGroups = useMemo(() => groupTvCollections(programmeCollections, search, genre, {year, format, credit}).filter(group => !program || group.series === program), [programmeCollections, search, genre, program, year, format, credit]);
  const featuredGroup = hasFilter ? filteredGroups[0] : program ? programGroup : allGroups[0];
  const featured = featuredGroup?.entries[0];
  const matches = showGrid ? filteredGroups.flatMap(group => group.entries) : [];
  const standalone = allGroups.filter(group => group.entries.length === 1).flatMap(group => group.entries);
  const homeGroups = allGroups.filter(group => group.entries.length > 1).slice(0, TV_HOME_RAIL_LIMIT);
  const diaTvPreview = useMemo(() => groupTvCollections(programmeCollections.filter(isDiaTvCollection)).map(group => group.entries[0]).slice(0, TV_RAIL_PREVIEW_LIMIT), [programmeCollections]);
  const sharePath = showFilms ? tvFilmsRoute : programGroup ? tvProgramRoute(programGroup.series, diaTv ? 'diatv' : undefined) : scopeRoute;
  const nostalgia = useMemo(() => groupTvCollections(programmeCollections, '', 'nostalgia').flatMap(group => group.entries), [programmeCollections]);
  useMetaTags({
    title: showFilms ? `${t('tvTube.films')} | TV Tube | Tube O2` : programGroup ? `${programGroup.series} | TV Tube | Tube O2` : diaTv ? 'DiaTV | TV Tube | Tube O2' : 'TV Tube | Tube O2',
    description: t(showFilms ? 'tvTube.filmsDescription' : 'tvTube.description'),
    url: `https://open2.tech${sharePath}`,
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

  function setEditorialFilter(key: 'year' | 'format' | 'credit', value: string) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { preventScrollReset: true });
  }

  function clearFilters() {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      next.delete('q');
      next.delete('genre');
      next.delete('year');
      next.delete('format');
      next.delete('credit');
      return next;
    }, { replace: true, preventScrollReset: true });
    searchInput.current?.focus();
  }

  const showEmpty = !query.isLoading && !query.isError && (showGrid ? !matches.length : !allGroups.length);
  const hero = featured ? tvArtwork(featured, featured.preview_video_thumbnail_url || featured.thumbnail_url || undefined) : undefined;

  return (
    <MainLayout>
      <div className="min-w-0 bg-zinc-950 text-white">
        <nav aria-label="TV Tube" className="border-b border-white/15 bg-zinc-950">
          <div className="container flex flex-wrap items-center gap-2 py-2">
            <Button asChild variant={showFilms || diaTv ? 'ghost' : 'default'} className={showFilms || diaTv ? 'min-h-11 text-white hover:bg-white/15 hover:text-white' : 'min-h-11'}>
              <Link to={tvRoute} aria-current={showFilms || diaTv ? undefined : 'page'}><Tv className="h-4 w-4" aria-hidden="true" />{t('tvTube.programmes')}</Link>
            </Button>
            <Button asChild variant={showFilms ? 'default' : 'ghost'} className={showFilms ? 'min-h-11' : 'min-h-11 text-white hover:bg-white/15 hover:text-white'}>
              <Link to={tvFilmsRoute} aria-current={showFilms ? 'page' : undefined}><Film className="h-4 w-4" aria-hidden="true" />{t('tvTube.films')}</Link>
            </Button>
            <Button asChild variant={diaTv ? 'default' : 'ghost'} className={diaTv ? 'min-h-11' : 'min-h-11 text-white hover:bg-white/15 hover:text-white'}>
              <Link to={tvDiaTvRoute} aria-current={diaTv ? 'page' : undefined}>DiaTV</Link>
            </Button>
            <ShareLinkButton title={showFilms ? t('tvTube.films') : programGroup?.series || (diaTv ? 'DiaTV' : 'TV Tube')} image={programGroup ? hero?.src : undefined} description={programGroup ? featured?.description || undefined : t(showFilms ? 'tvTube.filmsDescription' : 'tvTube.description')} path={sharePath} className="ml-auto min-h-11 border-white/30 bg-black/50 text-white hover:bg-white hover:text-black" />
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
          title={programGroup?.series || (diaTv ? 'DiaTV' : featured?.name) || t('tvTube.title')}
          description={diaTv && !program ? t('tvTube.catalogCount', { count: programmeCollections.length, series: allGroups.length }) : featured?.description || t(programGroup ? 'tvTube.programDescription' : 'tvTube.description')}
          image={hero?.src}
          imageFallback={hero?.fallbackSrc}
          className="[&_p]:line-clamp-3"
          actions={<>
            {featured ? <Button asChild><Link to={`/playlists/${featured.id}`}><Play className="h-4 w-4 fill-current" aria-hidden="true" />{t('tvTube.watchCollection')}</Link></Button> : <Button disabled aria-hidden="true" className="invisible"><Play className="h-4 w-4" aria-hidden="true" />{t('tvTube.watchCollection')}</Button>}
            {!program && (featuredGroup ? <Button asChild variant="outline" className="border-white/30 bg-black/50 text-white hover:bg-white hover:text-black"><Link to={tvProgramRoute(featuredGroup.series, diaTv ? 'diatv' : undefined)}>{t('tvTube.viewProgram')}</Link></Button> : <Button disabled aria-hidden="true" variant="outline" className="invisible">{t('tvTube.viewProgram')}</Button>)}
            {!program && <Button asChild variant="ghost" className="text-white hover:bg-white/15 hover:text-white"><a href="#tv-program-picker"><LayoutList className="h-4 w-4" aria-hidden="true" />{t('tvTube.browsePrograms')}</a></Button>}
          </>}
        >
          <p aria-hidden={!featured} className="text-xs font-medium text-zinc-200">{featured ? t('tvTube.videoCount', { count: featured.video_count ?? 0 }) : '\u00a0'}</p>
        </MediaBillboard>
        </div>

        <div className="container space-y-9 pb-14 pt-4 sm:pt-6">
          {program && <Link to={scopeRoute} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-zinc-200 hover:text-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('tvTube.backToTv')}</Link>}
          <div data-lab-region="tv-filters" className="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <label htmlFor="tv-program-picker" className="mb-1.5 block text-sm font-bold text-zinc-200">{t('tvTube.browsePrograms')}</label>
                <div className="relative">
                  <select
                    id="tv-program-picker"
                    className="h-11 w-full scroll-mt-24 appearance-none rounded-md border border-white/20 bg-zinc-900 px-3 pr-9 text-base text-white [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    disabled={query.isLoading || !programs.length}
                    value={programGroup?.series ?? ''}
                    onChange={event => navigate(event.target.value ? tvProgramRoute(event.target.value, diaTv ? 'diatv' : undefined) : scopeRoute)}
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
            <Link to={diaTv ? tvDiaTvRoute : tvShowsDirectoryRoute} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-zinc-200 hover:text-primary">{t('tvTube.allCollections')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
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
          {!query.isLoading && !query.isError && (editorialFacets.years.length > 0 || editorialFacets.formats.length > 0 || credits.length > 0 || hasEditorialFilter) && (
            <section aria-label={t('tvTube.editorialFilters')} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-end">
              <div className="min-w-0">
                <label htmlFor="tv-year-picker" className="mb-1.5 block text-sm font-bold text-zinc-200">{t('tvTube.year')}</label>
                <select id="tv-year-picker" value={year ?? ''} onChange={event => setEditorialFilter('year', event.target.value)}
                  className="h-11 w-full rounded-md border border-white/20 bg-zinc-900 px-3 text-white [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                  <option value="">{t('tvTube.allYears')}</option>
                  {year && !editorialFacets.years.some(([value]) => value === year) && <option value={year}>{year === 'unknown' ? t('tvTube.unknownYear') : year} (0)</option>}
                  {editorialFacets.years.map(([value,count]) => <option key={value} value={value}>{value === 'unknown' ? t('tvTube.unknownYear') : value} ({count})</option>)}
                </select>
              </div>
              <div className="min-w-0">
                <label htmlFor="tv-format-picker" className="mb-1.5 block text-sm font-bold text-zinc-200">{t('tvTube.collectionFormat')}</label>
                <select id="tv-format-picker" value={format ?? ''} onChange={event => setEditorialFilter('format', event.target.value)}
                  className="h-11 w-full rounded-md border border-white/20 bg-zinc-900 px-3 text-white [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                  <option value="">{t('tvTube.allFormats')}</option>
                  {format && !editorialFacets.formats.some(([value]) => value === format) && <option value={format}>{t('tvTube.collectionFormats.' + format)} (0)</option>}
                  {editorialFacets.formats.map(([value,count]) => <option key={value} value={value}>{t('tvTube.collectionFormats.' + value)} ({count})</option>)}
                </select>
              </div>
              {(credits.length > 0 || credit) && <div className="min-w-0">
                <label htmlFor="tv-credit-picker" className="mb-1.5 block text-sm font-bold text-zinc-200">{t('tvTube.editorialCredit')}</label>
                <select id="tv-credit-picker" value={credit ?? ''} onChange={event => setEditorialFilter('credit', event.target.value)}
                  className="h-11 w-full rounded-md border border-white/20 bg-zinc-900 px-3 text-white [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                  <option value="">{t('tvTube.allEditorialCredits')}</option>
                  {credit && !credits.some(([name]) => name === credit) && <option value={credit}>{credit} (0)</option>}
                  {credits.map(([name,count]) => <option key={name} value={name}>{name} ({count})</option>)}
                </select>
              </div>}
              {hasEditorialFilter && <Button type="button" variant="outline" onClick={clearFilters} className="min-h-11 border-white/20 bg-zinc-900 text-white hover:bg-white hover:text-black">{t('tvTube.clearFilters')}</Button>}
            </section>
          )}
          {query.isLoading && <CatalogLoading variant="poster" tone="dark" />}
          {query.isError && <CatalogState tone="dark" kind="error" title={t('tvTube.loadError')}
            action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('tvTube.retry')}</Button>} />}
          {showEmpty && (
            <CatalogState tone="dark" kind={hasFilter ? 'filtered' : 'empty'} icon={Film}
              title={t(program && !programGroup ? 'tvTube.programNotFound' : hasFilter ? 'tvTube.noResults' : 'tvTube.empty')}
              action={program && !programGroup ? <Button asChild variant="secondary"><Link to={scopeRoute}>{t('tvTube.backToTv')}</Link></Button>
                : hasFilter ? <Button variant="secondary" onClick={clearFilters}>{t(genre || hasEditorialFilter ? 'tvTube.clearFilters' : 'tvTube.clearSearch')}</Button> : undefined} />
          )}
          {home && !query.isError && <TvPersonalShelves />}
          {home && !query.isLoading && !query.isError && nostalgia.length > 0 && (
            <PosterRail title={t('tvTube.nostalgiaShelf')} items={nostalgia.slice(0, TV_RAIL_PREVIEW_LIMIT)}
              action={<Button type="button" variant="ghost" className="min-h-11 text-zinc-200 hover:bg-white/15 hover:text-white" onClick={() => setGenre('nostalgia')}>{t('tvTube.showAllNostalgia')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>}
            />
          )}
          {home && !query.isLoading && !query.isError && diaTvPreview.length > 0 && (
            <PosterRail title="DiaTV" items={diaTvPreview}
              action={<Link to={tvDiaTvRoute} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-zinc-200 hover:text-primary">{t('tvTube.allCollections')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
            />
          )}
          {home && !query.isError && homeGroups.map(group => (
            <PosterRail key={group.series} title={group.series} items={group.entries.slice(0, TV_RAIL_PREVIEW_LIMIT)}
              action={<Link to={tvProgramRoute(group.series)} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-zinc-200 hover:text-primary">{t('tvTube.viewProgram')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
            />
          ))}
          {home && !query.isError && standalone.length > 0 && <PosterRail title={t('tvTube.moreShows')} items={standalone.slice(0, TV_RAIL_PREVIEW_LIMIT)} />}
          {home && !query.isLoading && !query.isError && allGroups.length > 0 && (
            <div className="flex justify-center">
              <Button asChild variant="outline" className="min-h-11 border-white/30 bg-zinc-900 text-white hover:bg-white hover:text-black">
                <Link to={tvShowsDirectoryRoute}>{t('tvTube.allCollections')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              </Button>
            </div>
          )}
          {!query.isError && matches.length > 0 && (
            <ProgressiveShowGrid key={JSON.stringify([scopeRoute, program, search, genre, year, format, credit])} items={matches} seriesCount={filteredGroups.length}
              title={t(hasFilter ? 'tvTube.searchResults' : program ? 'tvTube.seasonsAndSpecials' : 'tvTube.allCollections')} />
          )}
          <p className="border-t border-white/15 pt-5 text-xs leading-relaxed text-zinc-300">{t('tvTube.disclaimer')}</p>
        </div>
        </>}
      </div>
    </MainLayout>
  );
}
