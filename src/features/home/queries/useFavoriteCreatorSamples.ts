import { useQueries } from '@tanstack/react-query';
import { listVideos } from '@/entities/video/video.api';
import { videoKeys } from '@/entities/video/video.keys';

/** Public catalog samples requested only after the viewer opts in. No inferred tags or extra profile storage. */
export function useFavoriteCreatorSamples(names: string[]) {
  return useQueries({queries:[...new Set(names)].slice(0,2).map(channelName=>{
    const params = {channelName,limit:12,includeEnrichment:false};
    return {queryKey:videoKeys.list(params),queryFn:({signal}:{signal:AbortSignal})=>listVideos(params,signal),staleTime:120_000,retry:1};
  })});
}
