import { supabase } from '@/shared/api/supabase/supabaseClient';
import { invokeEdgeFunction, getEdgeFunctionErrorDetails } from '@/shared/api/supabase/edgeFunctions';
import { tvCoverPath } from './tvTube';
import type { Playlist } from './playlist.types';

export function tvCoverUrl(playlist: Playlist): string | undefined {
  const path = tvCoverPath(playlist);
  return path ? supabase.storage.from('tv-tube-covers').getPublicUrl(path).data.publicUrl : undefined;
}

export async function generateTvCover(playlistId: string): Promise<{ path: string; reused: boolean }> {
  const { data, error } = await invokeEdgeFunction<{ path: string; reused: boolean }>('generate-tv-cover', { body: { playlistId } });
  if (error) {
    const details = await getEdgeFunctionErrorDetails(error);
    throw new Error(details.code ?? 'COVER_GENERATION_FAILED');
  }
  if (!data?.path) throw new Error('COVER_GENERATION_FAILED');
  return data;
}

export type TvCoverReadiness = { ready: true; reason: null } | { ready: false; reason: 'authorization' | 'provider' | 'storage' };
export async function checkTvCoverReadiness(): Promise<TvCoverReadiness> {
  const { data, error } = await invokeEdgeFunction<TvCoverReadiness>('generate-tv-cover', { body: { action: 'check' } });
  if (error || !data || !(data.ready === true && data.reason === null || data.ready === false && ['authorization', 'provider', 'storage'].includes(data.reason))) {
    throw new Error('COVER_CHECK_FAILED');
  }
  return data;
}
