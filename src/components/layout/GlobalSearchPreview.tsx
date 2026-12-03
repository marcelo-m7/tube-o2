import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Film, Layers3, UserRound } from 'lucide-react';
import { CommandGroup, CommandItem } from '@/components/ui/command';
import { useVideos } from '@/features/videos/queries/useVideos';
import { usePlaylists } from '@/features/playlists/queries/usePlaylists';
import { getVideoRoute } from '@/entities/video/video.routes';
import { catalogChannelRoute } from '@/features/videos/catalogFilters';
import { isDiscoveryVideo } from '@/features/home/discovery';

export const SEARCH_PREVIEW_DELAY = 350;

/** Mounted only while the search dialog has a meaningful query; a new term resets the timer. */
export function GlobalSearchPreview({ term, onSelect }: { term: string; onSelect: (route: string) => void }) {
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timeout = window.setTimeout(() => setReady(true), SEARCH_PREVIEW_DELAY);
    return () => window.clearTimeout(timeout);
  }, []);
  const enabled = ready && term.trim().length >= 2;
  const videos = useVideos({ searchQuery: term, limit: 6, projection: 'card', enabled });
  const collections = usePlaylists({ searchQuery: term, isPublic: true, onlyCollections: true, onlyWithVideos: true, limit: 3, enabled });
  if (!enabled) return null;
  const available = (videos.data ?? []).filter(isDiscoveryVideo);
  const channelMap = new Map<string, string>();
  for (const video of available) {
    const name = video.channel_name?.trim();
    if (name && name.toLocaleLowerCase().includes(term.toLocaleLowerCase()) && !/^(youtube|unknown channel|canal desconhecido|canal não confirmado|unknown)$/i.test(name)) channelMap.set(name.toLocaleLowerCase(), name);
  }
  const channels = [...channelMap.values()].slice(0, 3);
  const publicCollections = (collections.data ?? []).filter(item => item.is_public && !item.is_ordered && !item.course_code && !item.unit_code).slice(0, 3);
  const loading = videos.isLoading || collections.isPending;
  const failed = videos.isError || collections.isError;
  return <>
    {available.length > 0 && <CommandGroup heading={t('header.videos')}>
      {available.slice(0, 4).map(video => <CommandItem key={video.id} value={'video-'+video.id} onSelect={() => onSelect(getVideoRoute(video))} className="min-h-12 gap-3">
        <Film className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1"><span className="block line-clamp-2 break-words font-medium">{video.title}</span><span className="block truncate text-xs text-muted-foreground">{video.channel_name || t('labels.unknownChannel')}</span></span>
      </CommandItem>)}
    </CommandGroup>}
    {channels.length > 0 && <CommandGroup heading={t('globalSearch.channelMatches')}>
      {channels.map(name => <CommandItem key={name} value={'channel-'+name} onSelect={() => onSelect(catalogChannelRoute(name))} className="min-h-11 gap-3"><UserRound className="h-4 w-4 shrink-0" aria-hidden="true"/><span className="min-w-0 break-words">{name}</span></CommandItem>)}
    </CommandGroup>}
    {publicCollections.length > 0 && <CommandGroup heading={t('header.collections')}>
      {publicCollections.map(item => <CommandItem key={item.id} value={'collection-'+item.id} onSelect={() => onSelect('/playlists/'+item.id)} className="min-h-11 gap-3"><Layers3 className="h-4 w-4 shrink-0" aria-hidden="true"/><span className="min-w-0 break-words">{item.name}</span></CommandItem>)}
    </CommandGroup>}
    {loading && <p role="status" className="px-3 py-2 text-xs text-muted-foreground">{t('common.loading')}</p>}
    {failed && <p role="status" className="px-3 py-2 text-xs text-muted-foreground">{t('globalSearch.previewError')}</p>}
    {!loading && !failed && !available.length && !publicCollections.length && <p role="status" className="px-3 py-2 text-xs text-muted-foreground">{t('globalSearch.previewEmpty')}</p>}
  </>;
}
