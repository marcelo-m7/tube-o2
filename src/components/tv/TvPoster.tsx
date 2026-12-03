import { useCatalogOrigin } from '@/shared/hooks/useCatalogNavigation';
import { mediaCard } from '@/components/showcase/mediaCardStyles';
import { cn } from '@/lib/utils';
import { Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { tvArtwork, tvSeason } from '@/entities/playlist/tvTube';
import { LazyImage } from '@/shared/components/LazyImage';

export function TvPoster({ item }: { item: Playlist }) {
  const { t } = useTranslation();
  const origin = useCatalogOrigin();
  const { src, fallbackSrc } = tvArtwork(item);
  const season = tvSeason(item);

  return (
    <article className="min-w-0 space-y-2">
      <Link to={`/playlists/${item.id}`} state={origin} aria-label={item.name} className={cn("group relative isolate block aspect-[2/3]", mediaCard.surface, mediaCard.cinema, mediaCard.linkFocus)}>
        {src && <LazyImage
          src={src}
          fallbackSrc={fallbackSrc}
          referrerPolicy="no-referrer"
          alt=""
          fallbackClassName="absolute inset-0 -z-20 bg-zinc-900"
          className={mediaCard.artworkMotion}
        />}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/55 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 space-y-1 p-3 sm:p-4">
          {season !== undefined && <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-200">{t('tvTube.season', { season })}</p>}
          <h3 className={cn(mediaCard.title, "line-clamp-3 text-sm text-white sm:text-base")}>{item.name}</h3>
          <p className="flex items-center gap-1 text-xs text-zinc-200"><Play className="h-3 w-3" aria-hidden="true" />{t('tvTube.videoCount', { count: item.video_count ?? 0 })}</p>
        </div>
      </Link>
    </article>
  );
}
