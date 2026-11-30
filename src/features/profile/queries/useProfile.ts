import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notify } from '@/shared/lib/notify';
import { useAuth } from '@/features/auth/useAuth';
import { getContributorCount, getProfileById, getProfileByUsername, updateProfile, listProfiles, searchProfiles } from '@/entities/profile/profile.api';
import { profileKeys } from '@/entities/profile/profile.keys';
import type { Profile } from '@/entities/profile/profile.types';

export function useProfileById(userId: string | undefined) {
  return useQuery<Profile | null, Error>({
    queryKey: userId ? profileKeys.detail(userId) : profileKeys.detail(''),
    queryFn: async () => {
      if (!userId) throw new Error('User ID is required');
      return getProfileById(userId);
    },
    enabled: !!userId,
  });
}

export function useProfileByUsername(username: string | undefined) {
  return useQuery<Profile | null, Error>({
    queryKey: username ? profileKeys.byUsername(username) : profileKeys.byUsername(''),
    queryFn: async () => {
      if (!username) throw new Error('Username is required');
      return getProfileByUsername(username);
    },
    enabled: !!username,
  });
}

export function useUpdateProfile() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation<Profile, Error, Partial<Omit<Profile, 'id' | 'created_at' | 'submissions_count'>>>({
    mutationFn: async (updatedProfileData) => {
      if (!user) throw new Error(t('interactionFeedback.authRequired'));
      return updateProfile(user.id, updatedProfileData);
    },
    onSuccess: (updatedProfile) => {
      notify.success(t('interactionFeedback.profileUpdated'));
      queryClient.invalidateQueries({ queryKey: profileKeys.detail(user?.id ?? '') });
      if (updatedProfile.username) {
        queryClient.invalidateQueries({ queryKey: profileKeys.byUsername(updatedProfile.username) });
      }
    },
    onError: (error) => {
      notify.error(t('interactionFeedback.profileUpdateError'), { description: error.message });
    },
  });
}

export function useContributorCount() {
  return useQuery<number, Error>({
    queryKey: profileKeys.contributorCount(),
    queryFn: () => getContributorCount(),
  });
}

export function useProfiles() {
  return useQuery<Profile[], Error>({
    queryKey: profileKeys.list(),
    queryFn: () => listProfiles(),
  });
}

export function useSearchProfiles(query: string, limit = 10) {
  return useQuery<Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>[], Error>({
    queryKey: [...profileKeys.all, 'search', query, limit] as const,
    queryFn: () => searchProfiles(query, limit),
    enabled: query.trim().length > 0,
    staleTime: 30000, // Cache for 30 seconds
  });
}

export function useCurrentUserProfile() {
  const { user } = useAuth();
  return useProfileById(user?.id);
}

export function useIsEditor() {
  const { data: profile, isLoading } = useCurrentUserProfile();

  return {
    isEditor: profile?.role === 'editor' || profile?.role === 'admin',
    isLoading,
    role: profile?.role,
  };
}