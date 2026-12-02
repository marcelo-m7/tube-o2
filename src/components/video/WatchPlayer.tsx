import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Focus, Keyboard, RectangleHorizontal } from 'lucide-react';
import { readWatchPreference, saveWatchPreference } from '@/features/videos/playerPreferences';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Button } from '@/components/ui/button';
import { useYouTubePlayer } from '@/features/videos/useYouTubePlayer';
import { acceptsPlayerShortcut, runPlaybackShortcut } from '@/features/videos/playerShortcuts';
import { isWatchHistoryEnabled, setWatchHistoryEnabled, saveWatchPosition } from '@/features/videos/watchHistory';

interface WatchPlayerProps {
  videoId: string;
  title: string;
  historyScope?: string;
  catalogId?: string;
  startAt?: number;
  theater: boolean;
  onTheaterChange: (enabled: boolean) => void;
  focusMode: boolean;
  onFocusModeChange: (enabled: boolean) => void;
}

const shortcutRows = [
  ['K / Space', 'playPause'],
  ['J / L', 'seek10'],
  ['← / →', 'seek5'],
  ['↑ / ↓', 'volume'],
  ['M', 'mute'],
  ['0–9', 'jump'],
  ['T', 'theater'],
  ['I', 'focusMode'],
  ['< / >', 'speed'],
  ['F', 'fullscreen'],
  ['?', 'shortcutHelp'],
  ['Esc', 'exitViewingMode'],
] as const;

export function WatchPlayer({ videoId, title, historyScope, catalogId, startAt = 0, theater, onTheaterChange, focusMode, onFocusModeChange }: WatchPlayerProps) {
  const { t } = useTranslation();
  const [remember, setRemember] = useState(() => !!historyScope && isWatchHistoryEnabled(historyScope));
  const { hostRef, playerRef } = useYouTubePlayer(videoId, title, startAt, (position, duration, ended) => {
    if (historyScope && catalogId) saveWatchPosition(historyScope, { id: catalogId, youtubeId: videoId, title }, position, duration, ended);
  });
  const frameRegion = useRef<HTMLDivElement>(null);
  const [shortcuts, setShortcuts] = useState(() => readWatchPreference('shortcuts', true));
  const [help, setHelp] = useState(false);
  const helpId = useId();
  const helpButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    saveWatchPreference('shortcuts', shortcuts);
  }, [shortcuts]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const layoutKey = ['t', 'i', 'escape'].includes(key);
      if (!shortcuts || !acceptsPlayerShortcut(event, layoutKey)) return;
      if (key === '?') {
        event.preventDefault();
        if (!event.repeat) setHelp(previous => !previous);
        return;
      }
      if (key === 'escape' && help && !document.fullscreenElement) {
        event.preventDefault();
        if (!event.repeat) {
          setHelp(false);
          helpButton.current?.focus({ preventScroll: true });
        }
        return;
      }
      if (key === 'i') {
        event.preventDefault();
        if (!event.repeat) onFocusModeChange(!focusMode);
        return;
      }
      if (key === 't') {
        event.preventDefault();
        if (!event.repeat) {
          if (focusMode) onFocusModeChange(false);
          onTheaterChange(focusMode || !theater);
        }
        return;
      }
      if (key === 'escape' && (focusMode || theater) && !document.fullscreenElement) {
        event.preventDefault();
        if (!event.repeat) {
          if (focusMode) onFocusModeChange(false);
          else onTheaterChange(false);
        }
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
  }, [shortcuts, help, theater, onTheaterChange, focusMode, onFocusModeChange, playerRef]);

  return (
    <section aria-label={t('videoDetails.player.label')} className={focusMode ? 'dark text-foreground' : undefined}>
      <div ref={frameRegion} className="overflow-hidden rounded-lg bg-black">
        <AspectRatio ratio={16 / 9} className="overflow-hidden rounded-lg border border-white/15 bg-black">
          <div ref={hostRef} className="w-full h-full" />
        </AspectRatio>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1 border-b border-border/15 pb-2 [&>button]:min-h-11 [&>button]:rounded-md [&>button]:px-2.5">
        <Button type="button" variant={theater && !focusMode ? 'secondary' : 'outline'} size="sm"
          aria-pressed={theater && !focusMode} aria-keyshortcuts={shortcuts ? 'T' : undefined}
          onClick={() => {
            if (focusMode) onFocusModeChange(false);
            onTheaterChange(focusMode || !theater);
          }}>
          <RectangleHorizontal className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('videoDetails.player.theater')}
          <kbd className="ml-2 hidden rounded border border-border px-1 text-xs sm:inline">T</kbd>
        </Button>
        <Button type="button" variant={focusMode ? 'secondary' : 'outline'} size="sm"
          aria-pressed={focusMode} aria-keyshortcuts={shortcuts ? 'I' : undefined}
          onClick={() => onFocusModeChange(!focusMode)}>
          <Focus className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('videoDetails.player.focusMode')}
          <kbd className="ml-2 hidden rounded border border-border px-1 text-xs sm:inline">I</kbd>
        </Button>
        <Button ref={helpButton} type="button" variant="ghost" size="sm" aria-expanded={help} aria-controls={helpId} aria-keyshortcuts={shortcuts ? "?" : undefined} onClick={() => setHelp(previous => !previous)}>
          <Keyboard className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('videoDetails.player.shortcuts')}
          {shortcuts && <kbd aria-hidden="true" className="ml-2 hidden rounded border border-border px-1 text-xs sm:inline">?</kbd>}
        </Button>
      </div>
      {historyScope && catalogId && <div className="mt-3 space-y-1 text-sm">
        <label className="flex min-h-11 items-center gap-2 font-medium">
          <input type="checkbox" checked={remember} onChange={event => {
            setWatchHistoryEnabled(historyScope, event.target.checked);
            setRemember(isWatchHistoryEnabled(historyScope));
          }} />{t('watchHistory.enable')}
        </label>
        <p className="text-xs text-muted-foreground">{t('watchHistory.description')}</p>
      </div>}
      {help && (
        <div id={helpId} className="mt-2 space-y-3 rounded-md border border-border bg-card p-4 text-sm">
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
