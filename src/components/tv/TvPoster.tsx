import { Play, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { tvSeason } from '@/entities/playlist/tvTube';
import { tvCoverUrl } from '@/entities/playlist/tvTube.api';
import { LazyImage } from '@/shared/components/LazyImage';

export function TvPoster({ item, onGenerate }: { item: Playlist; onGenerate?: (item: Playlist) => void }) {
  const { t } = useTranslation();
  const cover = tvCoverUrl(item);
  const fallback = item.thumbnail_url || item.preview_video_thumbnail_url || undefined;
  const source = cover || fallback;
  const season = tvSeason(item);

  return (
    <article className="min-w-0 space-y-2">
      <Link to={`/playlists/${item.id}`} aria-label={item.name} className="group relative isolate block aspect-[2/3] overflow-hidden rounded-lg border border-white/15 bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
        {source && <LazyImage
          src={source}
          fallbackSrc={cover ? fallback : undefined}
          alt=""
          fallbackClassName="absolute inset-0 -z-20 bg-zinc-900"
          className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
        />}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/55 to-transparent" />
        {cover && <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded bg-black/85 px-1.5 py-1 text-[10px] font-bold text-white"><Sparkles className="h-3 w-3" aria-hidden="true" />{t('tvTube.aiArt')}</span>}
        <div className="absolute inset-x-0 bottom-0 space-y-1 p-3 sm:p-4">
          {season !== undefined && <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-200">{t('tvTube.season', { season })}</p>}
          <h3 className="line-clamp-3 break-words text-sm font-bold leading-tight tracking-tight sm:text-base">{item.name}</h3>
          <p className="flex items-center gap-1 text-xs text-zinc-200"><Play className="h-3 w-3" aria-hidden="true" />{t('tvTube.videoCount', { count: item.video_count ?? 0 })}</p>
        </div>
      </Link>
      {onGenerate && !cover && (
        <Button type="button" variant="outline" className="h-auto min-h-11 w-full gap-1.5 whitespace-normal border-white/20 bg-zinc-900 px-2 py-2 text-xs text-white hover:bg-zinc-800 hover:text-white" onClick={() => onGenerate(item)}>
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />{t('tvTube.generate')}
          <span className="sr-only"> {item.name}</span>
        </Button>
      )}
    </article>
  );
}
