import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { addFavorite, isFavorited, listFavorites, removeFavorite } from '@/entities/favorite/favorite.api';
import type { Favorite } from '@/entities/favorite/favorite.types';
import { useAuth } from '@/features/auth/useAuth';
import { notify } from '@/shared/lib/notify';

const favoriteKeys = {
  all: ['favorites'] as const,
  list: (userId: string | undefined) => [...favoriteKeys.all, userId ?? ''] as const,
  status: (userId: string | undefined, videoId: string | undefined) =>
    [...favoriteKeys.all, 'status', userId ?? '', videoId ?? ''] as const,
};

export function useFavorites(enabled = true) {
  const { user } = useAuth();

  return useQuery<Favorite[], Error>({
    queryKey: favoriteKeys.list(user?.id),
    queryFn: async () => {
      if (!user) return [];
      return listFavorites(user.id);
    },
    enabled: enabled && !!user,
  });
}

export function useIsFavorited(videoId: string | undefined) {
  const { user } = useAuth();

  return useQuery<boolean, Error>({
    queryKey: favoriteKeys.status(user?.id, videoId),
    queryFn: async () => {
      if (!user || !videoId) return false;
      return isFavorited(user.id, videoId);
    },
    enabled: !!user && !!videoId,
  });
}

export function useAddFavorite() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation<Favorite, Error, string>({
    mutationFn: async (videoId: string) => {
      if (!user) throw new Error(t('interactionFeedback.authRequired'));
      return addFavorite(user.id, videoId);
    },
    onSuccess: (newFavorite) => {
      notify.success(t('interactionFeedback.favoriteAdded'));
      queryClient.invalidateQueries({ queryKey: favoriteKeys.list(user?.id) });
      queryClient.invalidateQueries({ queryKey: favoriteKeys.status(user?.id, newFavorite.video_id) });
    },
    onError: (error) => {
      notify.error(t('interactionFeedback.favoriteAddError'), { description: error.message });
    },
  });
}

export function useRemoveFavorite() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: async (videoId: string) => {
      if (!user) throw new Error(t('interactionFeedback.authRequired'));
      return removeFavorite(user.id, videoId);
    },
    onSuccess: (_, videoId) => {
      notify.success(t('interactionFeedback.favoriteRemoved'));
      queryClient.invalidateQueries({ queryKey: favoriteKeys.list(user?.id) });
      queryClient.invalidateQueries({ queryKey: favoriteKeys.status(user?.id, videoId) });
    },
    onError: (error) => {
      notify.error(t('interactionFeedback.favoriteRemoveError'), { description: error.message });
    },
  });
}
