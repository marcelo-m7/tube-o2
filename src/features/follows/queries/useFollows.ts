import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notify } from '@/shared/lib/notify';
import {
  followByUsername,
  getFollowStatsByUsername,
  isFollowingByUsername,
  listFollowersByUsername,
  listFollowingByUsername,
  unfollowByUsername,
} from '@/entities/follow/follow.api';
import { followKeys } from '@/entities/follow/follow.keys';
import type { FollowStats, FollowUser } from '@/entities/follow/follow.types';
import { useAuth } from '@/features/auth/useAuth';

export function useFollowStats(username: string | undefined) {
  return useQuery<FollowStats, Error>({
    queryKey: followKeys.stats(username || ''),
    queryFn: async () => {
      if (!username) {
        return { followersCount: 0, followingCount: 0 };
      }
      return getFollowStatsByUsername(username);
    },
    enabled: !!username,
  });
}

export function useIsFollowing(username: string | undefined) {
  const { user } = useAuth();

  return useQuery<boolean, Error>({
    queryKey: followKeys.status(username || ''),
    queryFn: async () => {
      if (!user || !username) return false;
      return isFollowingByUsername(username);
    },
    enabled: !!user && !!username,
  });
}

export function useFollowers(username: string | undefined) {
  return useQuery<FollowUser[], Error>({
    queryKey: followKeys.followers(username || ''),
    queryFn: async () => {
      if (!username) return [];
      return listFollowersByUsername(username);
    },
    enabled: !!username,
  });
}

export function useFollowing(username: string | undefined) {
  return useQuery<FollowUser[], Error>({
    queryKey: followKeys.following(username || ''),
    queryFn: async () => {
      if (!username) return [];
      return listFollowingByUsername(username);
    },
    enabled: !!username,
  });
}

export function useFollowByUsername() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  return useMutation<string, Error, { targetUsername: string; currentUsername?: string }>({
    mutationFn: ({ targetUsername }) => followByUsername(targetUsername),
    onSuccess: (_, variables) => {
      notify.success(t('interactionFeedback.followed'));
      queryClient.invalidateQueries({ queryKey: followKeys.status(variables.targetUsername) });
      queryClient.invalidateQueries({ queryKey: followKeys.stats(variables.targetUsername) });
      queryClient.invalidateQueries({ queryKey: followKeys.followers(variables.targetUsername) });
      if (variables.currentUsername) {
        queryClient.invalidateQueries({ queryKey: followKeys.stats(variables.currentUsername) });
        queryClient.invalidateQueries({ queryKey: followKeys.following(variables.currentUsername) });
      }
    },
    onError: (error) => {
      notify.error(t('interactionFeedback.followError'), { description: error.message });
    },
  });
}

export function useUnfollowByUsername() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  return useMutation<number, Error, { targetUsername: string; currentUsername?: string }>({
    mutationFn: ({ targetUsername }) => unfollowByUsername(targetUsername),
    onSuccess: (_, variables) => {
      notify.success(t('interactionFeedback.unfollowed'));
      queryClient.invalidateQueries({ queryKey: followKeys.status(variables.targetUsername) });
      queryClient.invalidateQueries({ queryKey: followKeys.stats(variables.targetUsername) });
      queryClient.invalidateQueries({ queryKey: followKeys.followers(variables.targetUsername) });
      if (variables.currentUsername) {
        queryClient.invalidateQueries({ queryKey: followKeys.stats(variables.currentUsername) });
        queryClient.invalidateQueries({ queryKey: followKeys.following(variables.currentUsername) });
      }
    },
    onError: (error) => {
      notify.error(t('interactionFeedback.unfollowError'), { description: error.message });
    },
  });
}
