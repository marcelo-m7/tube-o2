import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, RectangleHorizontal } from 'lucide-react';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Button } from '@/components/ui/button';
import { useYouTubePlayer } from '@/features/videos/useYouTubePlayer';
import { acceptsPlayerShortcut, runPlaybackShortcut } from '@/features/videos/playerShortcuts';

interface WatchPlayerProps {
  videoId: string;
  title: string;
  theater: boolean;
  onTheaterChange: (enabled: boolean) => void;
}

const shortcutRows = [
  ['K / Space', 'playPause'],
  ['J / L', 'seek10'],
  ['← / →', 'seek5'],
  ['↑ / ↓', 'volume'],
  ['M', 'mute'],
  ['0–9', 'jump'],
  ['T', 'theater'],
  ['F', 'fullscreen'],
  ['Esc', 'exitTheater'],
] as const;

export function WatchPlayer({ videoId, title, theater, onTheaterChange }: WatchPlayerProps) {
  const { t } = useTranslation();
  const { hostRef, playerRef } = useYouTubePlayer(videoId, title);
  const frameRegion = useRef<HTMLDivElement>(null);
  const [shortcuts, setShortcuts] = useState(true);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!shortcuts || !acceptsPlayerShortcut(event)) return;
      const key = event.key.toLowerCase();
      if (key === 't' || (key === 'escape' && theater && !document.fullscreenElement)) {
        event.preventDefault();
        if (!event.repeat) onTheaterChange(key === 't' ? !theater : false);
        return;
      }
      if (key === 'f') {
        if (event.repeat) return;
        const region = frameRegion.current;
        if (document.fullscreenElement && document.exitFullscreen) {
          event.preventDefault();
          void document.exitFullscreen().catch(() => undefined);
        } else if (region?.requestFullscreen) {
          event.preventDefault();
          void region.requestFullscreen().catch(() => undefined);
        }
        return;
      }
      try {
        if (playerRef.current && runPlaybackShortcut(playerRef.current, key, event.repeat)) {
          event.preventDefault();
        }
      } catch {
        // Preserve browser/native player behavior if the API becomes unavailable.
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts, theater, onTheaterChange, playerRef]);

  return (
    <section aria-label={t('videoDetails.player.label')}>
      <div ref={frameRegion} className="bg-black">
        <AspectRatio ratio={16 / 9} className="overflow-hidden border border-border bg-black sm:shadow-[4px_4px_0_hsl(var(--border))]">
          <div ref={hostRef} className="w-full h-full" />
        </AspectRatio>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant={theater ? 'secondary' : 'outline'} size="sm"
          aria-pressed={theater} aria-keyshortcuts={shortcuts ? 'T' : undefined}
          onClick={() => onTheaterChange(!theater)}>
          <RectangleHorizontal className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('videoDetails.player.theater')}
          <kbd className="ml-2 hidden rounded border border-border px-1 text-xs sm:inline">T</kbd>
        </Button>
        <Button type="button" variant="ghost" size="sm" aria-expanded={help} onClick={() => setHelp(!help)}>
          <Keyboard className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('videoDetails.player.shortcuts')}
        </Button>
      </div>
      {help && (
        <div className="mt-2 space-y-3 rounded-md border border-border bg-card p-4 text-sm">
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={shortcuts} onChange={(event) => setShortcuts(event.target.checked)} />
            {t('videoDetails.player.enableShortcuts')}
          </label>
          <p className="text-muted-foreground">{t('videoDetails.player.keyboardHint')}</p>
          <dl className="grid gap-2 sm:grid-cols-2">
            {shortcutRows.map(([keys, action]) => (
              <div key={action} className="flex items-center justify-between gap-3">
                <dt>{t('videoDetails.player.' + action)}</dt>
                <dd><kbd className="whitespace-nowrap rounded border border-border bg-muted px-1.5 py-0.5 text-xs">{keys === 'K / Space' ? t('videoDetails.player.spaceKey') : keys}</kbd></dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
