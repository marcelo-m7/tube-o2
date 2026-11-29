import { useState, useEffect } from 'react';
import { getYouTubeThumbnail, getYouTubeWatchUrl } from '@/shared/lib/youtube';
import { extractSubmitVideoId } from './submitVideoSchema';

export interface YouTubeMetadata {
  videoId: string;
  title: string;
  channelName: string;
  thumbnailUrl: string;
  description?: string;
}

interface UseYouTubeMetadataResult {
  metadata: YouTubeMetadata | null;
  isLoading: boolean;
  error: string | null;
}

export function useYouTubeMetadata(url: string): UseYouTubeMetadataResult {
  const videoId = extractSubmitVideoId(url);
  const [result, setResult] = useState<{id: string; metadata: YouTubeMetadata | null; error: string | null} | null>(null);

  useEffect(() => {
    if (!videoId) return;
    const controller = new AbortController();
    let disposed = false;
    const debounce = setTimeout(async () => {
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(getYouTubeWatchUrl(videoId)), { signal: controller.signal });
        if (!response.ok) throw new Error('Preview unavailable');
        const data = await response.json();
        if (!disposed) setResult({id: videoId, error: null, metadata: {
          videoId, title: data.title, channelName: data.author_name, thumbnailUrl: getYouTubeThumbnail(videoId, 'high'), description: ''
        }});
      } catch {
        if (!disposed) setResult({id: videoId, error: 'Preview unavailable', metadata: null});
      } finally {
        clearTimeout(timeout);
      }
    }, 500);
    return () => { disposed = true; clearTimeout(debounce); controller.abort(); };
  }, [videoId]);

  const current = result?.id === videoId ? result : null;
  return {metadata: current?.metadata ?? null, isLoading: !!videoId && !current, error: current?.error ?? null};
}
