import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listPlaylists, listPlaylistVideos, listTvFilmVideos } from './playlist.api';

const { from, select, eq, inFilter, order, query, result } = vi.hoisted(() => {
  const result: { data: unknown[]; error: Error | null } = { data: [], error: null };
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    is: vi.fn(),
    gt: vi.fn(),
    range: vi.fn(),
    limit: vi.fn(),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.in.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.is.mockReturnValue(query);
  query.gt.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  query.range.mockReturnValue(query);
  return { from: vi.fn().mockReturnValue(query), select: query.select, eq: query.eq, inFilter: query.in, order: query.order, query, result };
});

vi.mock('@/shared/api/supabase/supabaseClient', () => ({ supabase: { from } }));

beforeEach(() => {
  vi.clearAllMocks();
  result.data = [];
  result.error = null;
  query.range.mockReset().mockReturnValue(query);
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


describe('TV Tube catalog projection', () => {
  it('selects only browsing metadata, preserves JSON numbers and cinema evidence, and keeps normal list reads unchanged', async () => {
    const evidence = { abc: { film_kind: 'feature', director: 'A director', production_year: 2020 } };
    result.data = [{
      id: 'one', name: 'Film archive', author_id: 'author',
      tv_section: 'tv-tube', tv_series: 'Cinema', tv_season: 2,
      tv_editorial_priority: 7, tv_format: 'cinema', tv_source_evidence_by_video: evidence,
      tv_official_program_url: null, preview_video_thumbnail_url: 'https://example.com/image.jpg',
    }];
    const [item] = await listPlaylists({ tvTube: true });
    expect(select.mock.calls[0][0]).toContain('tv_season:metadata->season');
    expect(select.mock.calls[0][0]).not.toContain('official_episode_evidence');
    expect(select.mock.calls[0][0]).not.toContain('source_urls');
    expect(item.metadata).toEqual({ section: 'tv-tube', series: 'Cinema', season: 2, editorial_priority: 7, format: 'cinema', source_evidence_by_video: evidence });
    expect(item).not.toHaveProperty('tv_season');
    expect(item.thumbnail_url).toBe('https://example.com/image.jpg');
    expect(query.range).toHaveBeenCalledWith(0, 499);
    expect(order).toHaveBeenCalledWith('id');

    result.data = [{ id: 'two', metadata: { official_episode_evidence: [{ id: 'source' }] } }];
    const [full] = await listPlaylists();
    expect(select).toHaveBeenLastCalledWith('*');
    expect(full.metadata).toEqual({ official_episode_evidence: [{ id: 'source' }] });
  });

  it('fetches all catalog pages in stable order without losing the last item', async () => {
    const make = (index: number) => ({ id: 'collection-' + index, tv_section: 'tv-tube' });
    query.range
      .mockResolvedValueOnce({ data: Array.from({ length: 500 }, (_, index) => make(index)), error: null })
      .mockResolvedValueOnce({ data: [make(500)], error: null });
    const items = await listPlaylists({ tvTube: true });
    expect(items).toHaveLength(501);
    expect(items[500].id).toBe('collection-500');
    expect(query.range.mock.calls).toEqual([[0, 499], [500, 999]]);
  });

  it('rejects a failed later page rather than reporting an incomplete catalog', async () => {
    query.range
      .mockResolvedValueOnce({ data: Array.from({ length: 500 }, (_, index) => ({ id: String(index) })), error: null })
      .mockResolvedValueOnce({ data: null, error: new Error('page unavailable') });
    await expect(listPlaylists({ tvTube: true })).rejects.toThrow('page unavailable');
  });
});
