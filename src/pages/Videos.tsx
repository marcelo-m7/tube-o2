import { useMemo, useState, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { clearCatalogFilters, readCatalogFilters, uniqueCatalogItems, writeCatalogFilter } from '@/features/videos/catalogFilters';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase';
import { orderDiscoveryCategories, surpriseVideo } from '@/features/home/discovery';
import { TopicExplorer } from '@/features/videos/components/TopicExplorer';
import { DiscoveryCategoryIcon } from '@/components/video/DiscoveryCategoryIcon';
import { getVideoRoute } from '@/entities/video/video.routes';
import { videoDurations } from '@/entities/video/videoDuration';
import { VideoCard } from '@/components/video/VideoCard';
import { useFeaturedVideos, useInfiniteVideos, useVideoSemanticTags } from '@/features/videos/queries/useVideos';
import { useCategories } from '@/features/categories/queries/useCategories';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, X, Shuffle, SlidersHorizontal, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from 'react-i18next';
import { useMetaTags } from '@/shared/hooks/useMetaTags';

const Videos = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  useMetaTags({
    title: `${t('videos.title')} | Tube O2`,
    description: t('videos.description'),
  });

  const [searchParams, setSearchParams] = useSearchParams();

  const filters = readCatalogFilters(searchParams);
  const showDetails = searchParams.get('view') === 'details';
  const { searchQuery, channelName, categoryIds: selectedCategoryIds, languages: selectedLanguages, sortBy: selectedSortBy,
    filterMode: selectedFilterMode, semanticTags: selectedSemanticTags, duration, featured: isFeatured } = filters;
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(searchQuery.trim());

  const setSearchQuery = (value: string) => setSearchParams((prev) => writeCatalogFilter(prev, 'query', value), { replace: true });
  const setSelectedSortBy = (value: typeof selectedSortBy) => setSearchParams((prev) => writeCatalogFilter(prev, 'sort', value));
  const setSelectedFilterMode = (value: typeof selectedFilterMode) => setSearchParams((prev) => writeCatalogFilter(prev, 'match', value));
  const updateArrayFilter = (key: 'category' | 'language' | 'topic', value: SetStateAction<string[]>) =>
    setSearchParams((prev) => {
      const current = readCatalogFilters(prev);
      const items = key === 'category' ? current.categoryIds : key === 'language' ? current.languages : current.semanticTags;
      return writeCatalogFilter(prev, key, typeof value === 'function' ? value(items) : value);
    });
  const setSelectedCategoryIds: Dispatch<SetStateAction<string[]>> = (value) => updateArrayFilter('category', value);
  const setSelectedLanguages: Dispatch<SetStateAction<string[]>> = (value) => updateArrayFilter('language', value);
  const setSelectedSemanticTags: Dispatch<SetStateAction<string[]>> = (value) => updateArrayFilter('topic', value);

  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const {
    data: videosPages,
    isLoading: videosLoading,
    isError: videosIsError,
    error: videosError,
    refetch: refetchVideos,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetching,
    isFetchNextPageError,
  } = useInfiniteVideos({
    searchQuery: debouncedSearchQuery || undefined,
    channelName: channelName || undefined,
    duration,
    categoryIds: selectedCategoryIds,
    languages: selectedLanguages,
    sortBy: selectedSortBy,
    filterMode: selectedFilterMode,
    semanticTags: selectedSemanticTags,
    pageSize: 24,
    projection: 'card',
    enabled: !isFeatured,
  });
  useEffect(() => {
    if (isFeatured || !hasNextPage || isFetching || isFetchNextPageError || videosIsError ||
      !loadMoreRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        void fetchNextPage({ cancelRefetch: false });
      }
    }, { rootMargin: '250px 0px', threshold: 0.01 });
    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [isFeatured, hasNextPage, isFetching, isFetchNextPageError, videosIsError, fetchNextPage]);

  const { data: featuredVideos, isLoading: featuredLoading, isError: featuredIsError, error: featuredError, refetch: refetchFeatured } = useFeaturedVideos(24, 0, isFeatured);
  const { data: categories = [], isLoading: categoriesLoading } = useCategories();
  const { data: semanticTagStats, isLoading: semanticTagsLoading, isError: semanticTagsError, refetch: refetchTopics } = useVideoSemanticTags(200, !isFeatured);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 250);

    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const handleClearFilters = () => {
    setDebouncedSearchQuery('');
    setSearchParams((prev) => clearCatalogFilters(prev));
  };

  const availableLanguages = useMemo(() => [
    { value: 'pt', label: t('common.language.pt') },
    { value: 'en', label: t('common.language.en') },
    { value: 'es', label: t('common.language.es') },
    { value: 'fr', label: t('common.language.fr') },
    { value: 'other', label: t('common.language.other') },
  ], [t]);

  const availableSemanticTags = useMemo(
    () => (semanticTagStats ?? []).filter((entry) => entry.video_count > 0),
    [semanticTagStats],
  );

  const renderedVideos = isFeatured ? featuredVideos : uniqueCatalogItems(videosPages?.pages ?? []);
  const isVideoListLoading = isFeatured ? featuredLoading : videosLoading;
  const isVideoListError = isFeatured ? featuredIsError : videosIsError;
  const hasResults = !!renderedVideos?.length;
  const videoListError = isFeatured ? featuredError : videosError;
  const hasFilters = !!(
    searchQuery || channelName || duration ||
    selectedCategoryIds.length > 0 ||
    selectedLanguages.length > 0 ||
    selectedSemanticTags.length > 0 ||
    selectedSortBy !== 'recent' ||
    selectedFilterMode !== 'all'
  );

  const sortOptions = useMemo(() => ([
    { value: 'recent', label: t('videos.sort.recent') },
    { value: 'mostViewed', label: t('videos.sort.mostViewed') },
    { value: 'mostFavorited', label: t('videos.sort.mostFavorited') },
  ]), [t]);

  const toggleArrayValue = (value: string, setValue: Dispatch<SetStateAction<string[]>>) => {
    setValue((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  };

  const handleSemanticTagClick = (tag: string) => {
    if (isFeatured) {
      setSearchParams((prev) => {
        const next = writeCatalogFilter(clearCatalogFilters(prev), 'topic', [tag]);
        next.delete('featured');
        return next;
      });
    } else toggleArrayValue(tag, setSelectedSemanticTags);
  };

  return (
    <MainLayout>
      <PageHero
        compact
        className="border-b border-border/15"
        title={t('videos.title')}
        description={t('videos.description')}
      />
      <div className="container py-5 sm:py-7">

        <nav data-lab-region="catalog-categories" aria-label={t('videos.categoryQuickFilters')} className="mb-4 flex h-12 max-w-full min-w-0 items-center gap-2 overflow-x-auto overscroll-x-contain pb-1">
          <Button size="sm" className="min-h-11 shrink-0 rounded-md" variant={!selectedCategoryIds.length && !isFeatured ? 'default' : 'outline'} aria-pressed={!selectedCategoryIds.length && !isFeatured} onClick={() => setSearchParams((prev) => { const next = writeCatalogFilter(prev, 'category', []); next.delete('featured'); return next; })}>{t('videos.allCategories')}</Button>
          {categoriesLoading && categories.length === 0 && Array.from({length:4},(_,i)=><Skeleton key={i} aria-hidden="true" className="h-9 w-24 shrink-0" />)}
          {orderDiscoveryCategories(categories).map((category) => (
            <Button key={category.id} size="sm" className="min-h-11 shrink-0 rounded-md" variant={selectedCategoryIds.includes(category.id) && !isFeatured ? 'default' : 'outline'} aria-pressed={selectedCategoryIds.includes(category.id) && !isFeatured} onClick={() => setSearchParams((prev) => {
              const current = readCatalogFilters(prev);
              const selected = current.featured ? [] : current.categoryIds;
              const next = writeCatalogFilter(prev, 'category', selected.includes(category.id) ? selected.filter((id) => id !== category.id) : [...selected, category.id]);
              next.delete('featured');
              return next;
            })}>
              <DiscoveryCategoryIcon slug={category.slug} className="mr-1 h-4 w-4 shrink-0" />{category.name}
            </Button>
          ))}
        </nav>
        {channelName && !isFeatured && <div className="mb-4 flex flex-wrap items-center gap-3 border border-border bg-card p-3"><span className="font-semibold">{t('videos.channelFilter', { channel: channelName })}</span><Button size="sm" variant="ghost" aria-label={t('videos.clearChannel')} onClick={() => setSearchParams((prev) => writeCatalogFilter(prev, 'channel', ''))}><X className="h-4 w-4" />{t('videos.clearChannel')}</Button></div>}
        <section className="mb-4 min-w-0" aria-label={t('videos.duration.label')}>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><Clock className="h-4 w-4" aria-hidden="true" />{t('videos.duration.label')}</h2>
          <div className="flex max-w-full min-w-0 gap-2 overflow-x-auto overscroll-x-contain pb-2">
            {(['all', ...videoDurations] as const).map(value => (
              <Button key={value} type="button" size="sm" className="min-h-11 shrink-0 rounded-md normal-case tracking-normal"
                variant={(duration ?? 'all') === value ? 'default' : 'outline'} aria-pressed={(duration ?? 'all') === value}
                onClick={() => setSearchParams(previous => writeCatalogFilter(previous, 'duration', value === 'all' ? '' : value))}>
                {t('videos.duration.' + value)}
              </Button>
            ))}
          </div>
          {duration && <p className="mt-1 text-xs text-muted-foreground">{t('videos.duration.knownOnly')}</p>}
        </section>
        {/* Search and Filter Controls */}
        <div data-lab-region="catalog-filters" className="mb-6 flex flex-wrap items-center gap-2 rounded-lg border border-border/20 bg-card p-3 [&_button]:min-h-11">
          <div className="relative w-full min-w-0 lg:min-w-[240px] lg:flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label={t('videos.searchPlaceholder')}
              placeholder={t('videos.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              disabled={isFeatured}
              className="h-11 w-full rounded-md border-input bg-muted/50 pl-10 pr-4 text-base focus-visible:ring-ring"
            />
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-between bg-muted/50 md:w-[220px]"
                disabled={isFeatured}
              >
                <span>
                  {selectedCategoryIds.length > 0
                    ? t(
                        selectedCategoryIds.length === 1
                          ? 'videos.multi.categorySelected'
                          : 'videos.multi.categoriesSelected',
                        { count: selectedCategoryIds.length },
                      )
                    : t('videos.allCategories')}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="max-h-80 w-72 overflow-y-auto" align="start">
              <DropdownMenuLabel>{t('videos.multi.categoriesLabel')}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="flex items-center justify-between gap-2 px-2 pb-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedCategoryIds(categories?.map((category) => category.id) ?? [])}
                >
                  {t('videos.multi.selectAll')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedCategoryIds([])}
                >
                  {t('videos.multi.clear')}
                </Button>
              </div>
              {categoriesLoading ? (
                <div className="p-2 text-muted-foreground">{t('videos.loadingCategories')}</div>
              ) : (
                categories?.map((category) => (
                  <DropdownMenuCheckboxItem
                    key={category.id}
                    checked={selectedCategoryIds.includes(category.id)}
                    onCheckedChange={() => toggleArrayValue(category.id, setSelectedCategoryIds)}
                  >
                    {category.name}
                  </DropdownMenuCheckboxItem>
                ))
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-between bg-muted/50 md:w-[200px]"
                disabled={isFeatured}
              >
                <span>
                  {selectedLanguages.length > 0
                    ? t(
                        selectedLanguages.length === 1
                          ? 'videos.multi.languageSelected'
                          : 'videos.multi.languagesSelected',
                        { count: selectedLanguages.length },
                      )
                    : t('videos.allLanguages')}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="max-h-80 w-64 overflow-y-auto" align="start">
              <DropdownMenuLabel>{t('videos.multi.languagesLabel')}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="flex items-center justify-between gap-2 px-2 pb-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedLanguages(availableLanguages.map((lang) => lang.value))}
                >
                  {t('videos.multi.selectAll')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedLanguages([])}
                >
                  {t('videos.multi.clear')}
                </Button>
              </div>
              {availableLanguages.map((lang) => (
                <DropdownMenuCheckboxItem
                  key={lang.value}
                  checked={selectedLanguages.includes(lang.value)}
                  onCheckedChange={() => toggleArrayValue(lang.value, setSelectedLanguages)}
                >
                  {lang.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-between bg-muted/50 md:w-[240px]"
                disabled={isFeatured}
              >
                <span>
                  {selectedSemanticTags.length > 0
                    ? t(
                        selectedSemanticTags.length === 1
                          ? 'videos.multi.tagSelected'
                          : 'videos.multi.tagsSelected',
                        { count: selectedSemanticTags.length },
                      )
                    : t('videos.allTags')}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="max-h-80 w-72 overflow-y-auto" align="start">
              <DropdownMenuLabel>{t('videos.multi.tagsLabel')}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="flex items-center justify-between gap-2 px-2 pb-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedSemanticTags(availableSemanticTags.map((entry) => entry.tag))}
                >
                  {t('videos.multi.selectAll')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedSemanticTags([])}
                >
                  {t('videos.multi.clear')}
                </Button>
              </div>
              {semanticTagsLoading ? (
                <div className="p-2 text-muted-foreground">{t('videos.loadingTags')}</div>
              ) : (
                availableSemanticTags.map((entry) => (
                  <DropdownMenuCheckboxItem
                    key={entry.tag}
                    checked={selectedSemanticTags.includes(entry.tag)}
                    onCheckedChange={() => toggleArrayValue(entry.tag, setSelectedSemanticTags)}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="truncate">{entry.tag}</span>
                      <span className="text-xs text-muted-foreground">{entry.video_count}</span>
                    </span>
                  </DropdownMenuCheckboxItem>
                ))
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <Select
            value={selectedSortBy}
            onValueChange={(value) => setSelectedSortBy(value as 'recent' | 'mostViewed' | 'mostFavorited')}
            disabled={isFeatured}
          >
            <SelectTrigger className="w-full md:w-[190px] bg-muted/50 border-0 focus:ring-primary/30">
              <SelectValue placeholder={t('videos.sort.label')} />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedFilterMode}
            onValueChange={(value) => setSelectedFilterMode(value as 'all' | 'any')}
            disabled={isFeatured}
          >
            <SelectTrigger className="w-full md:w-[190px] bg-muted/50 border-0 focus:ring-primary/30">
              <SelectValue placeholder={t('videos.matchMode.label')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('videos.matchMode.all')}</SelectItem>
              <SelectItem value="any">{t('videos.matchMode.any')}</SelectItem>
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button variant="outline" onClick={handleClearFilters} className="gap-2" disabled={isFeatured}>
              <X className="w-4 h-4" />
              {t('videos.clearFilters')}
            </Button>
          )}
        </div>

        {!isFeatured && (
          <details className="mb-4"><summary className="mb-2 cursor-pointer text-sm font-semibold text-muted-foreground">{t('videos.topicExplorerOptional')}</summary><TopicExplorer
            topics={availableSemanticTags}
            selected={selectedSemanticTags}
            loading={semanticTagsLoading}
            error={semanticTagsError}
            onRetry={() => void refetchTopics()}
            onToggle={handleSemanticTagClick}
          /></details>
        )}

        {!isFeatured && (
          <div data-lab-region="catalog-results" className="mb-4 flex min-h-7 flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span role="status" aria-live="polite">
              {isVideoListLoading ? t('common.loading') : (!videosIsError || hasResults) ? t((renderedVideos?.length ?? 0) === 1 ? 'videos.resultCountOne' : 'videos.resultCount', {count: renderedVideos?.length ?? 0}) : ''}
            </span>
            {selectedCategoryIds.map((id) => (
              <Button key={id} variant="outline" size="sm" className="h-7 gap-2 px-2" onClick={() => toggleArrayValue(id, setSelectedCategoryIds)}>
                {categories.find((category) => category.id === id)?.name ?? id}<X className="h-3 w-3" aria-hidden="true" />
              </Button>
            ))}
            {selectedLanguages.map((language) => (
              <Button key={language} variant="outline" size="sm" className="h-7 gap-2 px-2" onClick={() => toggleArrayValue(language, setSelectedLanguages)}>
                {availableLanguages.find((item) => item.value === language)?.label ?? language}<X className="h-3 w-3" aria-hidden="true" />
              </Button>
            ))}
            {selectedSemanticTags.map((tag) => (
              <Button
                key={tag}
                variant="outline"
                size="sm"
                className="h-7 gap-2 px-2"
                onClick={() => toggleArrayValue(tag, setSelectedSemanticTags)}
              >
                <span>{t('videos.activeTag', { tag })}</span>
                <X className="h-3 w-3" />
              </Button>
            ))}
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Button size="sm" variant="outline" disabled={!hasResults || isVideoListLoading} onClick={() => {
            const choice = surpriseVideo(renderedVideos ?? []);
            if (choice) navigate(getVideoRoute(choice));
          }}><Shuffle className="mr-2 h-4 w-4" aria-hidden="true" />{t('videos.surpriseResults')}</Button>
          <Button size="sm" variant={showDetails ? 'default' : 'ghost'} aria-pressed={showDetails} onClick={() => setSearchParams((prev) => writeCatalogFilter(prev, 'view', showDetails ? '' : 'details'), {replace: true})}><SlidersHorizontal className="mr-2 h-4 w-4" aria-hidden="true" />{t('videos.cardDetails')}</Button>
        </div>
        {/* Video List */}
        {isVideoListLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-3">
                  <Skeleton className="aspect-video rounded-2xl" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
        ) : isVideoListError && !hasResults ? (
          <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-6 text-center">
            <p className="text-sm text-foreground">{t('videos.loadingErrorTitle')}</p>
            <p className="mt-2 text-sm text-muted-foreground">{videoListError?.message || t('videos.loadingErrorDescription')}</p>
            <Button className="mt-4" onClick={() => void (isFeatured ? refetchFeatured() : refetchVideos())}>
              {t('videos.retry')}
            </Button>
          </div>
        ) : renderedVideos && renderedVideos.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {renderedVideos.map((video) => (
                <div key={video.id}>
                  <VideoCard video={video} variant="default" showDetails={showDetails} onTagClick={handleSemanticTagClick} />
                </div>
              ))}
            </div>
            {isVideoListError && hasResults && (
              <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/30 p-3 text-sm">
                <span>{t('videos.loadingErrorTitle')}</span>
                <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void (isFeatured ? refetchFeatured() : isFetchNextPageError ? fetchNextPage({ cancelRefetch: false }) : refetchVideos())}>{t('videos.retry')}</Button>
              </div>
            )}
            {!isFeatured && (
              <div className="mt-8 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
                <div ref={loadMoreRef} className="h-1 w-full" aria-hidden="true" />
                {isFetchingNextPage ? (
                  <span role="status">{t('videos.loadingMore')}</span>
                ) : isFetchNextPageError ? null : hasNextPage ? (
                  <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void fetchNextPage({ cancelRefetch: false })}>
                    {t('videos.loadMore')}
                  </Button>
                ) : (
                  <span>{t('videos.endOfResults')}</span>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            {isFeatured ? t('index.noFeaturedVideos') : t('videos.noVideosFound')}
            {!isFeatured && hasFilters && <div className="mt-4"><Button variant="outline" onClick={handleClearFilters}>{t('videos.clearFilters')}</Button></div>}
          </div>
        )}
      </div>
    </MainLayout>
  );
};

export default Videos;
