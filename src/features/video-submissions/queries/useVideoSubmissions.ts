import { useAuth } from '@/features/auth/useAuth';
import { viewerQueryKey } from '@/shared/lib/viewerQueryKey';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getRecentVideoSubmissions, getVideoSubmissionById, getVideoSubmissionsByIds, markVideoSubmissionClientError } from '@/entities/video_submission/video_submission.api';
import { videoAnalysisJobKeys } from '@/entities/video_analysis_job/video_analysis_job.keys';
import { videoSubmissionKeys } from '@/entities/video_submission/video_submission.keys';
import type { VideoSubmission } from '@/entities/video_submission/video_submission.types';
import { getEdgeFunctionErrorDetails, invokeEdgeFunction } from '@/shared/api/supabase/edgeFunctions';

import { submissionRefetchInterval, batchSubmissionRefetchInterval, recentSubmissionRefetchInterval } from '@/features/video-submissions/submissionPolling';

export function useVideoSubmission(id: string | undefined) {
  const { user, loading } = useAuth();
  return useQuery<VideoSubmission | null, Error>({
    queryKey: viewerQueryKey(videoSubmissionKeys.detail(id ?? ''), user?.id),
    queryFn: async () => {
      if (!id) return null;
      return getVideoSubmissionById(id);
    },
    enabled: !loading && !!user && !!id,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return submissionRefetchInterval(status);
    },
  });
}

export function useVideoSubmissions(ids: string[]) {
  const { user, loading } = useAuth();
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));

  return useQuery<VideoSubmission[], Error>({
    queryKey: viewerQueryKey(videoSubmissionKeys.list(uniqueIds), user?.id),
    queryFn: () => getVideoSubmissionsByIds(uniqueIds),
    enabled: !loading && !!user && uniqueIds.length > 0,
    refetchInterval: (query) => {
      return batchSubmissionRefetchInterval(query.state.data, uniqueIds.length);
    },
  });
}

export function useRecentVideoSubmissions(limit = 100, enabled = true) {
  const { user, loading } = useAuth();
  return useQuery<VideoSubmission[], Error>({
    queryKey: viewerQueryKey(videoSubmissionKeys.recent(limit), user?.id),
    queryFn: () => getRecentVideoSubmissions(limit),
    enabled: enabled && !loading && !!user,
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) => recentSubmissionRefetchInterval(query.state.data),
  });
}

export interface StartSubmissionProcessingPayload {
  submissionId: string;
  videoId: string;
  youtubeUrl: string;
}

export async function startVideoSubmissionProcessing(payload: StartSubmissionProcessingPayload) {
  const { data, error } = await invokeEdgeFunction('enrich-video', {
    body: { ...payload },
    headers: { 'Content-Type': 'application/json' },
  });

  if (error) {
    const details = await getEdgeFunctionErrorDetails(error);
    const retryAfterSuffix = details.retryAfterSeconds && details.retryAfterSeconds > 0
      ? ` Retry after ${Math.round(details.retryAfterSeconds)}s.`
      : '';
    const messageWithRetry = `${details.message}${retryAfterSuffix}`;
    const message = details.requestId
      ? `${messageWithRetry} (request ${details.requestId})`
      : messageWithRetry;

    await markVideoSubmissionClientError({
      submissionId: payload.submissionId,
      errorMessage: message,
      errorCode: details.code,
      stage: details.stage ?? 'start_processing',
    }).catch(() => undefined);

    throw new Error(message);
  }

  return data;
}

export function useStartSubmissionProcessing() {
  const queryClient = useQueryClient();

  return useMutation<unknown, Error, StartSubmissionProcessingPayload>({
    mutationFn: startVideoSubmissionProcessing,
    onSettled: (_data, _error, variables) => {
      if (variables) {
        queryClient.invalidateQueries({ queryKey: videoSubmissionKeys.detail(variables.submissionId) });
        queryClient.invalidateQueries({ queryKey: videoSubmissionKeys.lists() });
        queryClient.invalidateQueries({ queryKey: videoSubmissionKeys.recentLists() });
        queryClient.invalidateQueries({ queryKey: videoAnalysisJobKeys.bySubmission(variables.submissionId) });
        queryClient.invalidateQueries({ queryKey: videoAnalysisJobKeys.byVideo(variables.videoId) });
      }
    },
  });
}
