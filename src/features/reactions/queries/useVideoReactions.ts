import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { listReactionTotals, listOwnReactions, setReaction } from '@/entities/reaction/reaction.api';
import { reactionKeys, type ReactionType } from '@/entities/reaction/reaction.types';

export function useVideoReactions(videoId: string) {
  const { user, loading } = useAuth();
  const client = useQueryClient();
  const userId = user?.id;
  const totals = useQuery({queryKey: reactionKeys.totals(videoId),queryFn: ({signal}) => listReactionTotals(videoId,signal),enabled: !!videoId});
  const own = useQuery({queryKey: reactionKeys.own(videoId,userId),queryFn: ({signal}) => userId ? listOwnReactions(videoId,userId,signal) : Promise.resolve([]),enabled: !loading && !!userId && !!videoId});
  const mutation = useMutation({
    mutationFn: (input: {videoId: string; userId: string; reaction: ReactionType; active: boolean}) => setReaction(input),
    onSuccess: async (_, input) => {
      await Promise.all([client.invalidateQueries({queryKey:reactionKeys.totals(input.videoId)}),client.invalidateQueries({queryKey:reactionKeys.own(input.videoId,input.userId)})]);
    },
  });
  return {userId,loading,totals,own,mutation};
}
