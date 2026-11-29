import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PlaylistProgressBar } from '@/components/playlist/PlaylistProgressBar';
import { useRecentLearningPaths } from '../queries/usePlaylistProgress';

export function RecentLearningPaths() {
  const { t } = useTranslation();
  const { data = [], isLoading, isError, refetch } = useRecentLearningPaths();

  return (
    <section aria-label={t('playlists.resumeTitle')} className="mb-8 border-2 border-border bg-card p-4">
      <h2 className="flex items-center gap-2 text-lg font-black"><BookOpen className="h-5 w-5" aria-hidden="true" />{t('playlists.resumeTitle')}</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">{t('playlists.resumeDescription')}</p>
      {isLoading ? <Skeleton className="h-20 w-full" />
        : isError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
          <span>{t('playlistDetails.progressUnavailable')}</span><Button size="sm" variant="outline" onClick={() => void refetch()}>{t('videos.retry')}</Button>
        </div>
        : !data.length ? <p className="text-sm text-muted-foreground">{t('playlists.resumeEmpty')}</p>
        : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.map(({ playlist, watched, total }) => (
            <article key={playlist.id} className="flex min-w-0 flex-col gap-3 border border-border p-3">
              <h3 className="line-clamp-2 font-semibold">{playlist.name}</h3>
              {playlist.course_code && <p className="text-xs text-muted-foreground">{playlist.course_code}{playlist.unit_code ? ' · ' + playlist.unit_code : ''}</p>}
              <PlaylistProgressBar watched={watched} total={total} />
              <Button asChild variant="outline" size="sm" className="mt-auto justify-between">
                <Link to={`/playlists/${playlist.id}`}>{t(watched === total ? 'playlists.resumeReview' : 'playlists.resumeOpen')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              </Button>
            </article>
          ))}
        </div>}
    </section>
  );
}
