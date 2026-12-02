import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { CatalogState } from '@/components/showcase/CatalogState';
import { useId, useMemo, useRef } from 'react';
import { TvFilmShelf } from './TvFilmShelf';
import { TvFilmContinueWatching } from './TvFilmContinueWatching';
import { useAuth } from '@/features/auth/useAuth';
import { watchHistoryScope } from '@/features/videos/watchHistory';
import { groupFilmEntries, filmKinds, selectFeaturedFilm } from '../filmCatalog';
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
}

export function TvFilmCatalog({ collections, loading, failed, retryCollections, search, onSearch }: TvFilmCatalogProps) {
  const { t } = useTranslation();
  const { user, loading:authLoading } = useAuth();
  const scope=watchHistoryScope(user?.id);
  const searchId = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const films = useTvFilmVideos(collections.map(collection => collection.id));
  const pending = loading || (collections.length > 0 && films.isPending);
  const failure = failed || films.isError;

  const { groups, count } = useMemo(() => groupFilmEntries(collections, films.data ?? [], search), [collections, films.data, search]);
  const searching = Boolean(search.trim());
  const featured = !pending && !failure && !searching ? selectFeaturedFilm(groups) : undefined;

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
      {featured && <MediaBillboard headingLevel={2} kicker={t('tvTube.featured') + ' · ' + t('tvTube.films')} title={featured.video.title}
        description={featured.collection.name} image={getReliableYouTubeThumbnailUrl(featured.video.thumbnail_url, '/placeholder.svg')} imageFallback="/placeholder.svg"
        className="rounded-lg [&_h2]:line-clamp-3 [&_p]:line-clamp-2"
        actions={<Button asChild><Link to={playlistVideoRoute(featured.video,featured.collection.id)}><Play className="h-4 w-4 fill-current" aria-hidden="true"/>{t('streaming.watch')}</Link></Button>}>
        {!!featured.video.duration_seconds && featured.video.duration_seconds > 0 && <p className="text-sm font-medium text-zinc-200">{formatDuration(featured.video.duration_seconds)}</p>}
      </MediaBillboard>}
      {!authLoading && !pending && !failure && !searching && <TvFilmContinueWatching key={scope} scope={scope} groups={groups} />}
      {failure ? (
        <CatalogState tone="dark" kind="error" title={t('tvTube.filmsError')}
          action={<Button variant="secondary" onClick={failed ? retryCollections : () => void films.refetch()}>{t('tvTube.retry')}</Button>} />
      ) : pending ? (
        <CatalogLoading variant="film" tone="dark" />
      ) : !count ? (
        <CatalogState tone="dark" kind={search.trim() ? 'filtered' : 'empty'} icon={Film}
          title={t(search.trim() ? 'tvTube.noFilmsFound' : 'tvTube.emptyFilms')}
          action={search.trim() ? <Button variant="secondary" onClick={() => { onSearch(''); searchInput.current?.focus(); }}>{t('tvTube.clearSearch')}</Button> : undefined} />
      ) : filmKinds.map(kind => {
        const entries = groups.get(kind);
        return entries?.length ? <TvFilmShelf key={kind} kind={kind} entries={entries} searching={searching} /> : null;
      })}
      <p className="border-t border-white/15 pt-5 text-xs leading-relaxed text-zinc-300">{t('tvTube.disclaimer')}</p>
    </div>
  );
}
