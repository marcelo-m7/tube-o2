import { describe, expect, it } from 'vitest';
import type { Playlist } from './playlist.types';
import { buildRecentLearningPaths } from './recentLearning';

describe('recent learning paths', () => {
  it('preserves activity order, excludes invisible and stale records, and deduplicates current videos', () => {
    const playlists = [{ id: 'a' }, { id: 'b' }, { id: 'stale' }] as Playlist[];
    const member = (playlist_id: string, video_id: string, visible = true) => ({ playlist_id, video_id, video: visible ? { id: video_id } : null });
    const rows = buildRecentLearningPaths(['b', 'hidden', 'a', 'stale', 'b'], playlists, [
      member('a','1'), member('a','1'), member('a','2'), member('a','hidden',false), member('b','3'), member('stale','4'),
    ], [
      {playlist_id:'a',video_id:'1'}, {playlist_id:'a',video_id:'removed'}, {playlist_id:'b',video_id:'3'}, {playlist_id:'stale',video_id:'old'},
    ]);
    expect(rows.map(({playlist, watched, total}) => [playlist.id, watched, total])).toEqual([['b',1,1],['a',1,2]]);
  });
});
