import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { listReactionTotals, listOwnReactions, listReactionHighlights, listWeeklyViewHighlights, setReaction } from '@/entities/reaction/reaction.api';
import { reactionKeys, type ReactionType, type ReactionPeriod } from '@/entities/reaction/reaction.types';

export function useReactionHighlights(reaction: ReactionType, period: ReactionPeriod = 'all') {
  return useQuery({queryKey: reactionKeys.highlight(reaction,period), queryFn: ({signal}) => listReactionHighlights(reaction,period,signal), staleTime: 60_000});
}

export function useVideoReactions(videoId: string) {
  const { user, loading } = useAuth();
  const client = useQueryClient();
  const userId = user?.id;
  const totals = useQuery({queryKey: reactionKeys.totals(videoId),queryFn: ({signal}) => listReactionTotals(videoId,signal),enabled: !!videoId});
  const own = useQuery({queryKey: reactionKeys.own(videoId,userId),queryFn: ({signal}) => userId ? listOwnReactions(videoId,userId,signal) : Promise.resolve([]),enabled: !loading && !!userId && !!videoId});
  const mutation = useMutation({
    mutationFn: (input: {videoId: string; userId: string; reaction: ReactionType; active: boolean}) => setReaction(input),
    onSuccess: async (_, input) => {
      await Promise.all([client.invalidateQueries({queryKey:reactionKeys.totals(input.videoId)}),client.invalidateQueries({queryKey:reactionKeys.own(input.videoId,input.userId)}),client.invalidateQueries({queryKey:reactionKeys.highlight(input.reaction)})]);
    },
  });
  return {userId,loading,totals,own,mutation};
}

export function useWeeklyViewHighlights() {
  return useQuery({
    queryKey: ['video-weekly-view-highlights'] as const,
    queryFn: ({signal}) => listWeeklyViewHighlights(signal),
    staleTime: 300_000,
    retry: 1,
  });
}
