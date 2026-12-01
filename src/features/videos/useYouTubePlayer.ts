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

export function useYouTubePlayer(videoId: string, title: string) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let active = true;
    let instance: YouTubePlayer | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = document.createElement('iframe');
    const url = new URL(getYouTubeEmbedUrl(videoId));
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
      active = false;
      playerRef.current = null;
      clearTimeout(timer);
      try { instance?.destroy(); } catch { /* The embed may already be detached. */ }
      host.replaceChildren();
    };
  }, [videoId, title]);

  return { hostRef, playerRef };
}
