import { useQuery } from '@tanstack/react-query';
import { listVideoTopicTags } from '@/entities/video/video.api';
import { videoKeys } from '@/entities/video/video.keys';
import { viewerQueryKey } from '@/shared/lib/viewerQueryKey';
import { useAuth } from '@/features/auth/useAuth';
import { favoriteTopicNames } from '../personalDiscovery';

export function useFavoriteTopics(videoIds: string[], enabled: boolean) {
  const { user } = useAuth();
  const ids = [...new Set(videoIds)].slice(0, 24).sort();
  return useQuery({
    queryKey: viewerQueryKey(videoKeys.favoriteTopicTags(ids), user?.id),
    queryFn: async ({ signal }) => favoriteTopicNames(await listVideoTopicTags(ids, signal)),
    enabled: enabled && !!user && ids.length > 0,
    staleTime: 120_000,
    retry: 1,
  });
}
