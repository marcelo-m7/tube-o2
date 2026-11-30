import { useMutation, useQueryClient } from '@tanstack/react-query';
import { processTubeAnalysisJob } from '@/entities/video_analysis_job/video_analysis_job.api';
import { videoAnalysisJobKeys } from '@/entities/video_analysis_job/video_analysis_job.keys';

export function useProcessTubeAnalysisJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: processTubeAnalysisJob,
    retry: false,
    onSettled: () => queryClient.invalidateQueries({ queryKey: videoAnalysisJobKeys.all }),
  });
}
