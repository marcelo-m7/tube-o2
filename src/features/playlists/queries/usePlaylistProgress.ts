import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notify } from '@/shared/lib/notify';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/useAuth';
import { playlistKeys } from '@/entities/playlist/playlist.keys';
import type { PlaylistProgress } from '@/entities/playlist/playlist.types';
import { listPlaylistProgress, listRecentLearningPaths, markVideoWatched } from '@/entities/playlist/playlist.api';

export function usePlaylistProgress(playlistId: string | undefined) {
  const { user } = useAuth();

  return useQuery<PlaylistProgress[], Error>({
    queryKey: playlistId ? playlistKeys.progress(playlistId, user?.id) : playlistKeys.progress('', user?.id),
    queryFn: async () => {
      if (!playlistId || !user?.id) return [];
      return listPlaylistProgress(playlistId, user.id);
    },
    enabled: !!playlistId && !!user?.id,
  });
}

export function useRecentLearningPaths() {
  const { user, loading } = useAuth();
  return useQuery({
    queryKey: playlistKeys.recentLearning(user?.id),
    queryFn: ({ signal }) => user?.id ? listRecentLearningPaths(user.id, signal) : Promise.resolve([]),
    enabled: !loading && !!user?.id,
    staleTime: 60_000,
  });
}

export function useRecentTvCollections() {
  const { user, loading } = useAuth();
  return useQuery({
    queryKey: playlistKeys.recentTv(user?.id),
    queryFn: ({ signal }) => user?.id ? listRecentLearningPaths(user.id, signal, 'tv') : Promise.resolve([]),
    enabled: !loading && !!user?.id,
    staleTime: 60_000,
  });
}

export function useMarkVideoWatched() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { t } = useTranslation();

  return useMutation<PlaylistProgress, Error, { playlistId: string; videoId: string; watched: boolean; lastPositionSeconds?: number }>({
    mutationFn: async ({ playlistId, videoId, watched, lastPositionSeconds = 0 }) => {
      if (!user?.id) throw new Error('Must be logged in to track progress');
      return markVideoWatched({
        playlistId,
        userId: user.id,
        videoId,
        watched,
        lastPositionSeconds,
      });
    },
    onSuccess: (record, variables) => {
      queryClient.invalidateQueries({ queryKey: playlistKeys.progress(variables.playlistId, record.user_id) });
      queryClient.invalidateQueries({ queryKey: playlistKeys.recentLearning(record.user_id) });
      queryClient.invalidateQueries({ queryKey: playlistKeys.recentTv(record.user_id) });
      notify.success(
        variables.watched
          ? t('playlists.feedback.markWatchedSuccess')
          : t('playlists.feedback.markUnwatchedSuccess'),
      );
    },
    onError: () => {
      notify.error(t('playlists.feedback.progressError'), { description: t('feedback.retryHint') });
    },
  });
}
