import { useId, useRef } from 'react';
import { Film, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { VideoDurationBadge } from '@/components/video/VideoDurationBadge';
import type { Playlist, PlaylistVideo } from '@/entities/playlist/playlist.types';
import { matchesTvFilm, tvFilmKind } from '@/entities/playlist/tvTube';
import { LazyImage } from '@/shared/components/LazyImage';
import { getYouTubeThumbnailSrcSet } from '@/shared/lib/youtube';
import { playlistVideoRoute } from '@/features/playlists/learningProgress';
import { useTvFilmVideos } from '@/features/playlists/queries/usePlaylistVideos';

type FilmKind = ReturnType<typeof tvFilmKind>;
type FilmEntry = { collection: Playlist; video: NonNullable<PlaylistVideo['video']> };
const kinds: FilmKind[] = ['features', 'shorts', 'documentaries', 'otherFilms'];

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
  const searchId = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const films = useTvFilmVideos(collections.map(collection => collection.id));
  const pending = loading || (collections.length > 0 && films.isPending);
  const failure = failed || films.isError;

  const videosByCollection = new Map<string, NonNullable<PlaylistVideo['video']>[]>();
  for (const { playlist_id, video } of films.data ?? []) {
    if (!video) continue;
    const videos = videosByCollection.get(playlist_id);
    if (videos) videos.push(video);
    else videosByCollection.set(playlist_id, [video]);
  }

  const groups = new Map<FilmKind, FilmEntry[]>();
  const seen = new Set<string>();
  for (const collection of collections) {
    const kind = tvFilmKind(collection);
    for (const video of videosByCollection.get(collection.id) ?? []) {
      if (seen.has(video.id) || !matchesTvFilm(search, video.title, collection.name)) continue;
      seen.add(video.id);
      const group = groups.get(kind);
      if (group) group.push({ collection, video });
      else groups.set(kind, [{ collection, video }]);
    }
  }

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
      {failure ? (
        <div role="alert" className="space-y-3 rounded-lg border border-white/20 p-5">
          <p>{t('tvTube.filmsError')}</p>
          <Button variant="secondary" onClick={failed ? retryCollections : () => void films.refetch()}>{t('tvTube.retry')}</Button>
        </div>
      ) : pending ? (
        <div role="status" aria-label={t('common.loading')} className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map(key => <Skeleton key={key} className="aspect-video rounded-lg bg-zinc-800" />)}
        </div>
      ) : !seen.size ? (
        <div className="space-y-3 rounded-lg border border-white/15 p-8 text-center text-zinc-200">
          <Film className="mx-auto h-8 w-8" aria-hidden="true" />
          <p role="status">{t(search.trim() ? 'tvTube.noFilmsFound' : 'tvTube.emptyFilms')}</p>
          {search.trim() && <Button variant="secondary" onClick={() => { onSearch(''); searchInput.current?.focus(); }}>{t('tvTube.clearSearch')}</Button>}
        </div>
      ) : kinds.map(kind => {
        const entries = groups.get(kind);
        if (!entries?.length) return null;
        return (
          <section key={kind} aria-labelledby={`${searchId}-${kind}`} className="space-y-3">
            <h2 id={`${searchId}-${kind}`} className="text-xl font-bold sm:text-2xl">{t(`tvTube.${kind}`)}</h2>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {entries.map(({ video, collection }) => (
                <Link key={video.id} to={playlistVideoRoute(video, collection.id)} aria-label={video.title}
                  className="group min-w-0 overflow-hidden rounded-lg border border-white/15 bg-zinc-900 hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  <div className="relative aspect-video overflow-hidden bg-zinc-800">
                    <LazyImage src={video.thumbnail_url || '/placeholder.svg'} srcSet={getYouTubeThumbnailSrcSet(video.thumbnail_url)}
                      sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw" alt="" retryOriginalOnResponsiveError fallbackSrc="/placeholder.svg"
                      className="motion-safe:transition-transform motion-safe:group-hover:scale-105" />
                    <VideoDurationBadge durationSeconds={video.duration_seconds} />
                  </div>
                  <div className="space-y-1 p-2.5 sm:p-3">
                    <h3 className="line-clamp-3 break-words text-sm font-bold normal-case tracking-normal sm:text-base">{video.title}</h3>
                    <p className="line-clamp-2 break-words text-xs text-zinc-300">{collection.name}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
      <p className="border-t border-white/15 pt-5 text-xs leading-relaxed text-zinc-300">{t('tvTube.disclaimer')}</p>
    </div>
  );
}
