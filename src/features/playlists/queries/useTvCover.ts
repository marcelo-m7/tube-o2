import { useMutation, useQueryClient } from '@tanstack/react-query';
import { playlistKeys } from '@/entities/playlist/playlist.keys';
import { generateTvCover } from '@/entities/playlist/tvTube.api';

export function useGenerateTvCover() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: generateTvCover,
    retry: false,
    onSuccess: async () => { await client.invalidateQueries({ queryKey: playlistKeys.all }); },
  });
}
