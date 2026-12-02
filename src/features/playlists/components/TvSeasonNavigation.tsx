import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePlaylists } from '../queries/usePlaylists';
import { groupTvCollections, isTvFilmCollection, tvSeries } from '@/entities/playlist/tvTube';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { cn } from '@/lib/utils';

/** Shares the existing TV catalog query and follows its authoritative season order. */
export function TvSeasonNavigation({ playlist }: { playlist: Playlist }) {
  const { t } = useTranslation();
  const catalog = usePlaylists({ tvTube: true, isPublic: true, onlyCollections: true, onlyWithVideos: true });
  const series = tvSeries(playlist);
  const items = groupTvCollections((catalog.data ?? []).filter(item => !isTvFilmCollection(item)))
    .find(group => group.series === series)?.entries ?? [];
  if (items.length < 2 || !items.some(item => item.id === playlist.id)) return null;
  return (
    <nav aria-label={t('tvTube.seasonsAndSpecials')} className="mb-6 space-y-2">
      <h2 className="text-sm font-bold">{t('tvTube.seasonsAndSpecials')}</h2>
      <ul className="flex flex-wrap gap-2">
        {items.map(item => (
          <li key={item.id} className="min-w-0 max-w-full">
            <Link to={'/playlists/' + item.id} aria-current={item.id === playlist.id ? 'page' : undefined}
              className={cn('inline-flex min-h-11 max-w-full items-center rounded-md border px-3 py-2 text-sm font-medium break-words focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                item.id === playlist.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-primary')}>
              {item.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
