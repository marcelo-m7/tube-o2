import { useEffect, useRef } from 'react';
import { getYouTubeEmbedUrl } from '@/shared/lib/youtube';
import type { PlaybackControls } from '@/features/videos/playerShortcuts';

interface YouTubePlayer extends PlaybackControls {
  destroy(): void;
}
interface YouTubeAPI {
  Player: new (element: HTMLIFrameElement, options: {
    events: { onReady: (event: { target: YouTubePlayer }) => void };
  }) => YouTubePlayer;
}

const API_SRC = 'https://www.youtube.com/iframe_api';
const getAPI = () => (window as Window & { YT?: YouTubeAPI }).YT;

export function useYouTubePlayer(videoId: string, title: string, startAt = 0, onProgress?: (position: number, duration: number, ended: boolean) => void) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const progressRef = useRef(onProgress);
  useEffect(() => { progressRef.current = onProgress; }, [onProgress]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let active = true;
    let instance: YouTubePlayer | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let played = false;
    const capture = () => {
      const player = playerRef.current;
      if (!player) return;
      try {
        const state = player.getPlayerState();
        if (state === 1) played = true;
        if (played && [0, 1, 2].includes(state)) {
          progressRef.current?.(player.getCurrentTime(), player.getDuration(), state === 0);
        }
      } catch { /* Native playback remains usable. */ }
    };
    const interval = window.setInterval(capture, 5000);
    window.addEventListener('pagehide', capture);
    document.addEventListener('visibilitychange', capture);
    const frame = document.createElement('iframe');
    const url = new URL(getYouTubeEmbedUrl(videoId));
    if (startAt > 0) url.searchParams.set('start', String(startAt));
    url.searchParams.set('enablejsapi', '1');
    url.searchParams.set('origin', window.location.origin);
    frame.src = url.href;
    frame.title = title;
    frame.className = 'w-full h-full';
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    host.appendChild(frame);

    // Keep the native embed usable even if the API script is blocked.
    if (!getAPI()?.Player && !document.querySelector('script[src="' + API_SRC + '"]')) {
      const script = document.createElement('script');
      script.src = API_SRC;
      script.async = true;
      script.addEventListener('error', () => script.remove(), { once: true });
      document.head.appendChild(script);
    }

    let attempts = 0;
    const connect = () => {
      if (!active) return;
      const api = getAPI();
      if (api?.Player) {
        try {
          instance = new api.Player(frame, {
            events: {
              onReady: ({ target }) => {
                if (active) playerRef.current = target;
              },
            },
          });
        } catch {
          // Native iframe playback and controls remain available.
        }
      } else if (++attempts < 100) {
        timer = setTimeout(connect, 100);
      }
    };
    connect();

    return () => {
      capture();
      window.clearInterval(interval);
      window.removeEventListener('pagehide', capture);
      document.removeEventListener('visibilitychange', capture);
      active = false;
      playerRef.current = null;
      clearTimeout(timer);
      try { instance?.destroy(); } catch { /* The embed may already be detached. */ }
      host.replaceChildren();
    };
  }, [videoId, title, startAt]);

  return { hostRef, playerRef };
}
