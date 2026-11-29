import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { viewerQueryKey } from './viewerQueryKey';

describe('viewer-scoped query cache', () => {
  it('never resolves one account’s cached response for another account or guest', () => {
    const client = new QueryClient();
    const key = ['playlists', 'detail', 'private-playlist'] as const;
    client.setQueryData(viewerQueryKey(key, 'alice'), { title: 'Private' });
    expect(client.getQueryData(viewerQueryKey(key, 'bob'))).toBeUndefined();
    expect(client.getQueryData(viewerQueryKey(key))).toBeUndefined();
    expect(client.getQueryData(viewerQueryKey(key, 'alice'))).toEqual({ title: 'Private' });
    client.clear();
  });

  it('retains prefix invalidation for existing mutations', async () => {
    const client = new QueryClient();
    const key = ['video-submissions', 'detail', 'one'] as const;
    client.setQueryData(viewerQueryKey(key, 'alice'), 'pending');
    client.setQueryData(viewerQueryKey(key, 'bob'), 'pending');
    await client.invalidateQueries({ queryKey: key, refetchType: 'none' });
    expect(client.getQueryState(viewerQueryKey(key, 'alice'))?.isInvalidated).toBe(true);
    expect(client.getQueryState(viewerQueryKey(key, 'bob'))?.isInvalidated).toBe(true);
    client.clear();
  });
});
