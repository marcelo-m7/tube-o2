import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { CatalogState } from '@/components/showcase/CatalogState';
import { Skeleton } from '@/components/ui/skeleton';
import { useId, useMemo, useRef } from 'react';
import { TvFilmShelf } from './TvFilmShelf';
import { TvFilmContinueWatching } from './TvFilmContinueWatching';
import { useAuth } from '@/features/auth/useAuth';
import { watchHistoryScope } from '@/features/videos/watchHistory';
import { groupFilmEntries, filmKinds, selectFeaturedFilm, availableFilmThemes, type FilmTheme } from '../filmCatalog';
import { Film, Search, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MediaBillboard } from '@/components/showcase/MediaBillboard';
import { getReliableYouTubeThumbnailUrl } from '@/shared/lib/youtube';
import { formatDuration } from '@/shared/lib/format';
import { playlistVideoRoute } from '../learningProgress';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { useTvFilmVideos } from '@/features/playlists/queries/usePlaylistVideos';

interface TvFilmCatalogProps {
  collections: Playlist[];
  loading: boolean;
  failed: boolean;
  retryCollections: () => void;
  search: string;
  onSearch: (value: string) => void;
  theme?: FilmTheme;
  onTheme: (theme?: FilmTheme) => void;
  onClear: () => void;
}

export function TvFilmCatalog({ collections, loading, failed, retryCollections, search, onSearch, theme, onTheme, onClear }: TvFilmCatalogProps) {
  const { t } = useTranslation();
  const { user, loading:authLoading } = useAuth();
  const scope=watchHistoryScope(user?.id);
  const searchId = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const films = useTvFilmVideos(collections.map(collection => collection.id));
  const pending = loading || (collections.length > 0 && films.isPending);
  const failure = failed || films.isError;

  const { groups, count } = useMemo(() => groupFilmEntries(collections, films.data ?? [], search, theme), [collections, films.data, search, theme]);
  const facets = useMemo(() => availableFilmThemes(collections, films.data ?? []), [collections, films.data]);
  const searching = Boolean(search.trim());
  const filtered = searching || Boolean(theme);
  const featured = !pending && !failure && !filtered ? selectFeaturedFilm(groups) : undefined;

  return (
    <div className="container min-w-0 space-y-8 pb-14 pt-6 sm:pt-10">
      <div className="space-y-3">
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl">{t('tvTube.films')}</h1>
        <p className="max-w-2xl text-sm text-zinc-300 sm:text-base">{t('tvTube.filmsDescription')}</p>
      </div>
      <div className="relative max-w-md">
        <label htmlFor={searchId} className="sr-only">{t('tvTube.searchFilms')}</label>
        <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-zinc-300" aria-hidden="true" />
        <Input ref={searchInput} id={searchId} type="search" value={search} onChange={event => onSearch(event.target.value)}
          placeholder={t('tvTube.searchFilms')} className="h-11 rounded-md border-white/20 bg-zinc-900 pl-10 text-base text-white placeholder:text-zinc-300 focus-visible:ring-primary focus-visible:ring-offset-zinc-950" />
      </div>
      <section data-lab-region="tv-film-themes" aria-busy={pending} aria-label={t('tvTube.filmThemes')} className="space-y-2">
        <h2 className="text-sm font-bold">{t('tvTube.filmThemes')}</h2>
        <p className="text-xs text-zinc-300">{t('tvTube.filmThemeHint')}</p>
        <div className="flex min-h-[3.25rem] items-center gap-2 overflow-x-auto py-1 [&_button]:shrink-0">
          <Button type="button" disabled={pending || failure} size="sm" variant={!theme?'default':'outline'} aria-pressed={!theme} onClick={()=>onTheme()} className={!theme?'min-h-11':'min-h-11 border-white/20 bg-zinc-900 text-white hover:bg-white hover:text-black'}>{t('tvTube.allFilmThemes')}</Button>
          {!pending && !failure && (theme && !facets.some(item=>item.theme===theme) ? [...facets,{theme,count:0}] : facets).map(item=><Button key={item.theme} type="button" size="sm" variant={theme===item.theme?'default':'outline'} aria-pressed={theme===item.theme} onClick={()=>onTheme(theme===item.theme?undefined:item.theme)} className={theme===item.theme?'min-h-11':'min-h-11 border-white/20 bg-zinc-900 text-white hover:bg-white hover:text-black'}>
            {t('tvTube.filmTheme.'+item.theme)} <span className="ml-1 tabular-nums">({item.count})</span>
          </Button>)}
        </div>
      </section>
      {pending && !filtered && !failure && <div data-lab-region="tv-film-feature" aria-hidden="true" className="relative min-h-[34rem] overflow-hidden rounded-lg bg-zinc-900 md:min-h-[30rem] xl:min-h-[34rem]">
        <Skeleton className="absolute inset-0 rounded-lg bg-zinc-800/60" />
        <div className="absolute inset-x-0 bottom-0 space-y-4 p-6 sm:p-8">
          <Skeleton className="h-4 w-24 rounded bg-zinc-700" />
          <Skeleton className="h-16 w-2/3 max-w-lg rounded bg-zinc-700" />
          <Skeleton className="h-10 w-1/2 max-w-xs rounded bg-zinc-700" />
        </div>
      </div>}
      {featured && <div data-lab-region="tv-film-feature"><MediaBillboard stableHomeLayout headingLevel={2} kicker={t('tvTube.featured') + ' · ' + t('tvTube.films')} title={featured.video.title}
        description={featured.collection.name} image={getReliableYouTubeThumbnailUrl(featured.video.thumbnail_url, '/placeholder.svg')} imageFallback="/placeholder.svg"
        className="rounded-lg [&_h2]:line-clamp-3 [&_p]:line-clamp-2"
        actions={<Button asChild><Link to={playlistVideoRoute(featured.video,featured.collection.id)}><Play className="h-4 w-4 fill-current" aria-hidden="true"/>{t('streaming.watch')}</Link></Button>}>
        {!!featured.video.duration_seconds && featured.video.duration_seconds > 0 && <p className="text-sm font-medium text-zinc-200">{formatDuration(featured.video.duration_seconds)}</p>}
      </MediaBillboard></div>}
      {!authLoading && !pending && !failure && !filtered && <TvFilmContinueWatching key={scope} scope={scope} groups={groups} />}
      {failure ? (
        <CatalogState tone="dark" kind="error" title={t('tvTube.filmsError')}
          action={<Button variant="secondary" onClick={failed ? retryCollections : () => void films.refetch()}>{t('tvTube.retry')}</Button>} />
      ) : pending ? (
        <CatalogLoading variant="film" tone="dark" />
      ) : !count ? (
        <CatalogState tone="dark" kind={filtered ? 'filtered' : 'empty'} icon={Film}
          title={t(theme ? 'tvTube.noFilmThemeResults' : searching ? 'tvTube.noFilmsFound' : 'tvTube.emptyFilms')}
          action={filtered ? <Button variant="secondary" onClick={() => { onClear(); searchInput.current?.focus(); }}>{t(theme?'tvTube.clearFilters':'tvTube.clearSearch')}</Button> : undefined} />
      ) : filmKinds.map(kind => {
        const entries = groups.get(kind);
        return entries?.length ? <TvFilmShelf key={kind} kind={kind} entries={entries} searching={filtered} /> : null;
      })}
      <p className="border-t border-white/15 pt-5 text-xs leading-relaxed text-zinc-300">{t('tvTube.disclaimer')}</p>
    </div>
  );
}
