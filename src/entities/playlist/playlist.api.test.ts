import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listPlaylistVideos, listTvFilmVideos } from './playlist.api';

const { from, select, eq, inFilter, order, query } = vi.hoisted(() => {
  const result = { data: [], error: null };
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.in.mockReturnValue(query);
  query.order.mockReturnValue(query);
  return { from: vi.fn().mockReturnValue(query), select: query.select, eq: query.eq, inFilter: query.in, order: query.order, query };
});

vi.mock('@/shared/api/supabase/supabaseClient', () => ({ supabase: { from } }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('collection ordering queries', () => {
  it('uses the same deterministic tie-break as the reorder RPC candidate', async () => {
    await expect(listPlaylistVideos('playlist-1')).resolves.toEqual([]);
    expect(from).toHaveBeenCalledWith('playlist_videos');
    expect(select).toHaveBeenCalledOnce();
    expect(eq).toHaveBeenCalledWith('playlist_id', 'playlist-1');
    expect(order.mock.calls).toEqual([['position'], ['video_id']]);
  });

  it('groups film memberships before applying the same stable sequence', async () => {
    await expect(listTvFilmVideos(['playlist-1', 'playlist-2'])).resolves.toEqual([]);
    expect(inFilter).toHaveBeenCalledWith('playlist_id', ['playlist-1', 'playlist-2']);
    expect(query.order.mock.calls).toEqual([['playlist_id'], ['position'], ['video_id']]);
  });
});
