import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/showcase/SectionHeader';
import { LazyImage } from '@/shared/components/LazyImage';
import { getYouTubeThumbnail, getYouTubeThumbnailSrcSet } from '@/shared/lib/youtube';
import { formatDuration } from '@/shared/lib/format';
import { clearWatchHistory, readWatchHistory, removeWatchEntry, watchResumeRoute } from '@/features/videos/watchHistory';

export function ContinueWatching({ scope }: { scope: string }) {
  const { t } = useTranslation();
  const [entries, setEntries] = useState(() => readWatchHistory(scope));
  if (!entries.length) return null;
  return (
    <section aria-labelledby="continue-watching" className="border-b border-border/15 py-6" data-lab-region="home-continue-watching">
      <div className="container min-w-0">
        <SectionHeader compact id="continue-watching" title={t('watchHistory.title')} description={t('watchHistory.description')}
          action={<Button variant="ghost" onClick={() => { clearWatchHistory(scope); setEntries([]); }}>{t('watchHistory.clear')}</Button>} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {entries.slice(0, 6).map(entry => (
            <article key={entry.id} className="relative min-w-0 overflow-hidden rounded-lg border border-border/20 bg-card">
              <Link to={watchResumeRoute(entry)} className="grid min-w-0 grid-cols-[6rem_minmax(0,1fr)] items-center gap-3 p-3 pr-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <LazyImage src={getYouTubeThumbnail(entry.youtubeId)} srcSet={getYouTubeThumbnailSrcSet(getYouTubeThumbnail(entry.youtubeId))} sizes="96px" retryOriginalOnResponsiveError fallbackSrc="/placeholder.svg" alt="" fallbackClassName="aspect-video rounded" className="object-cover" loading="lazy" />
                <div className="min-w-0 space-y-2">
                  <h3 className="line-clamp-2 break-words text-sm font-bold">{entry.title}</h3>
                  <progress value={entry.position} max={entry.duration} aria-label={t('watchHistory.progress')} className="block h-1.5 w-full accent-primary" />
                  <p className="text-xs text-muted-foreground">{t('watchHistory.resume', { time: formatDuration(entry.position) })}</p>
                </div>
              </Link>
              <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-11 w-11" aria-label={t('watchHistory.remove') + ': ' + entry.title}
                onClick={() => { removeWatchEntry(scope, entry.id); setEntries(readWatchHistory(scope)); }}><X className="h-4 w-4" aria-hidden="true" /></Button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
