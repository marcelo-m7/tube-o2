import { useTranslation } from 'react-i18next';
import { PlaylistCard } from '@/components/playlist/PlaylistCard';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { isPublicCollection, rankRelatedCollections } from '@/entities/playlist/relatedCollections';
import { isTvCollection } from '@/entities/playlist/tvTube';
import { usePlaylists } from '@/features/playlists/queries/usePlaylists';

export function RelatedCollections({ playlist }: { playlist: Playlist }) {
  const { t } = useTranslation();
  const tv = isTvCollection(playlist);
  const enabled = isPublicCollection(playlist) && (tv || (playlist.tags?.length ?? 0) > 0);
  // Same cache key as TV Tube and season navigation: one projected catalog,
  // rather than a second unprojected request limited to the newest 100 rows.
  const { data } = usePlaylists(tv
    ? { tvTube: true, isPublic: true, onlyCollections: true, onlyWithVideos: true, enabled }
    : { isPublic: true, onlyCollections: true, onlyWithVideos: true, limit: 100, enabled });
  const related = rankRelatedCollections(playlist, data ?? []);
  if (!related.length) return null;

  return (
    <section className="mt-10 space-y-4 border-t-2 border-border pt-5" aria-label={t('playlistDetails.relatedCollections')}>
      <h2 className="text-2xl font-black">{t('playlistDetails.relatedCollections')}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {related.map(item => <PlaylistCard key={item.id} playlist={item} compact />)}
      </div>
    </section>
  );
}
