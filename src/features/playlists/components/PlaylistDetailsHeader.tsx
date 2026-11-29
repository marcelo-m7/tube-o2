import React from 'react';
import { useTranslation } from 'react-i18next';
import { LazyImage } from '@/shared/components/LazyImage';
import { formatDuration } from '@/shared/lib/format';
import { Badge } from '@/components/ui/badge';
import { GraduationCap, ListVideo, Lock, BookOpen, Code, Globe } from 'lucide-react';
import { Playlist } from '../index';

interface PlaylistDetailsHeaderProps {
  playlist: Playlist;
  thumbnail: string;
}

export const PlaylistDetailsHeader: React.FC<PlaylistDetailsHeaderProps> = ({ playlist, thumbnail }) => {
  const { t } = useTranslation();

  return (
    <div className="grid gap-4 mb-5 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] md:gap-6 items-start">
      <div className="aspect-video w-full overflow-hidden border border-border bg-muted">
        <LazyImage src={thumbnail} alt="" fallbackSrc="/placeholder.svg" loading="eager" />
      </div>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {playlist.is_ordered ? (
            <Badge variant="secondary" className="gap-1">
              <GraduationCap className="w-3 h-3" /> {t('playlists.learningPath')}
            </Badge>
          ) : (
            <Badge variant="secondary" className="gap-1">
              <ListVideo className="w-3 h-3" /> {t('playlists.collection')}
            </Badge>
          )}
          {!playlist.is_public && (
            <Badge variant="outline" className="gap-1 text-yellow-700 border-yellow-500 bg-yellow-500/10">
              <Lock className="w-3 h-3" /> {t('playlistDetails.privateTitle')}
            </Badge>
          )}
        </div>
        <h1 className="text-2xl md:text-4xl font-bold leading-tight break-words">{playlist.name}</h1>
        <p className="text-sm text-muted-foreground break-words">
          {playlist.author?.username ? t('playlistDetails.byAuthor', { author: playlist.author.display_name || playlist.author.username }) : t('playlistDetails.anonymousAuthor')}
        </p>
        <p className="text-muted-foreground text-sm md:text-base max-w-2xl break-words">
          {playlist.description || t('playlistDetails.noDescription')}
        </p>
        <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
          {typeof playlist.video_count === "number" && <span>{t("playlists.videoCount", { count: playlist.video_count })}</span>}
          {!!playlist.total_duration_seconds && <span>· {formatDuration(playlist.total_duration_seconds)}</span>}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {playlist.course_code && (
            <Badge variant="outline" className="gap-1">
              <BookOpen className="w-3.5 h-3.5" /> {playlist.course_code}
            </Badge>
          )}
          {playlist.unit_code && (
            <Badge variant="outline" className="gap-1">
              <Code className="w-3.5 h-3.5" /> {playlist.unit_code}
            </Badge>
          )}
          <Badge variant="outline" className="gap-1 uppercase">
            <Globe className="w-3.5 h-3.5" /> {playlist.language}
          </Badge>
        </div>
      </div>
    </div>
  );
};