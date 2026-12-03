import React from 'react';
import { useTranslation } from 'react-i18next';
import { Play, Loader2, ImageOff } from 'lucide-react';
import { LazyImage } from '@/shared/components/LazyImage';
import type { YouTubeMetadata } from '../useYouTubeMetadata';

interface VideoPreviewCardProps {
  metadata: YouTubeMetadata | null;
  loading?: boolean;
  failed?: boolean;
}

export const VideoPreviewCard: React.FC<VideoPreviewCardProps> = ({ metadata, loading = false, failed = false }) => {
  const { t } = useTranslation();

  if (!metadata) {
    return (
      <div role="status" className="flex aspect-video min-w-0 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/50 bg-muted/50 p-4 text-center text-muted-foreground">
        {loading ? <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" /> : failed ? <ImageOff className="h-8 w-8" aria-hidden="true" /> : <Play className="h-10 w-10 opacity-50" aria-hidden="true" />}
        <p className="text-sm">{t(loading ? "common.loading" : failed ? "submit.previewUnavailable" : "submit.previewPlaceholder")}</p>
      </div>
    );
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-border/60 bg-card motion-safe:animate-fade-in">
      <div className="relative aspect-video">
        <LazyImage src={metadata.thumbnailUrl} alt="" fallbackSrc="/placeholder.svg" loading="eager" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/10">
          <div className="w-16 h-16 rounded-full bg-primary/90 flex items-center justify-center shadow-lg">
            <Play className="w-7 h-7 text-primary-foreground ml-1" fill="currentColor" />
          </div>
        </div>
      </div>
      
      <div className="p-4 space-y-2">
        <h3 className="line-clamp-2 break-words font-semibold normal-case tracking-normal">{metadata.title}</h3>
        <p className="break-words text-sm text-muted-foreground">{metadata.channelName || t("labels.unknownChannel")}</p>
      </div>
    </div>
  );
};