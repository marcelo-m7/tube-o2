import { useTranslation } from 'react-i18next';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2 } from 'lucide-react';

interface PlaylistProgressBarProps {
  watched: number;
  total: number;
  className?: string;
}

export function PlaylistProgressBar({ watched, total, className }: PlaylistProgressBarProps) {
  const { t } = useTranslation();
  const percent = total > 0 ? Math.min(100, Math.max(0, watched / total * 100)) : 0;
  const isComplete = watched === total && total > 0;

  return (
    <div className={className}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">
          {t('playlistDetails.yourProgress')}
        </span>
        <span className="flex items-center gap-1 font-medium tabular-nums">
          {isComplete && <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-primary" />}
          {watched}/{total} {t('playlistDetails.videosWatched')}
        </span>
      </div>
      <Progress 
        value={percent}
        aria-label={t("playlistDetails.yourProgress")} 
        className="h-2.5"
      />
      {isComplete && (
        <p className="mt-2 text-sm font-medium text-foreground">
          {t('playlistDetails.playlistComplete')}
        </p>
      )}
    </div>
  );
}