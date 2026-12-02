import { describe, expect, it } from 'vitest';
import type { PlaylistProgress, PlaylistVideo } from '@/entities/playlist/playlist.types';
import { summarizePlaylistProgress, canViewPlaylist, getPlaylistSequence, playlistVideoRoute, readPlaylistContext } from './learningProgress';

const video = (id: string, available = true) => ({ video_id: id, video: available ? { id, title: id } : null } as PlaylistVideo);
const progress = (id: string, watched = true) => ({ video_id: id, watched } as PlaylistProgress);
describe('playlist learning continuity', () => {
  it('counts current available videos only, deduplicates and resumes the first unwatched item', () => {
    const result = summarizePlaylistProgress([video('a'), video('a'), video('b'), video('c', false)], [progress('a'), progress('removed'), progress('a')]);
    expect(result).toMatchObject({total: 2, watched: 1, next: {video_id: 'b'}});
  });
  it('does not suggest another video once complete', () => {
    expect(summarizePlaylistProgress([video('a')], [progress('a')]).next).toBeUndefined();
  });
  it('allows explicit viewer collaborators before they record progress, not unrelated users', () => {
    const playlist = { is_public: false, author_id: 'owner' };
    const collaborators = [{ user_id: 'viewer', role: 'viewer' as const }];
    expect(canViewPlaylist(playlist, 'viewer', collaborators, false)).toBe(true);
    expect(canViewPlaylist(playlist, 'owner', [], false)).toBe(true);
    expect(canViewPlaylist(playlist, 'stranger', collaborators, false)).toBe(false);
    expect(canViewPlaylist(playlist, undefined, collaborators, false)).toBe(false);
  });
});

describe('playlist video navigation', () => {
  it('preserves the playlist in shareable video URLs and rejects invalid context', () => {
    const id = '93ea293a-9be0-4c6b-9f7b-2fc27fe15a99';
    expect(playlistVideoRoute({id:'a', slug:'lesson-a'}, id)).toBe('/videos/lesson-a?playlist=' + id);
    expect(readPlaylistContext('?playlist=' + id)).toBe(id);
    expect(readPlaylistContext('?playlist=invalid')).toBeUndefined();
    expect(playlistVideoRoute({id:'a', slug:'lesson-a'}, id, 42)).toBe('/videos/lesson-a?playlist=' + id + '&t=42');
    expect(playlistVideoRoute({id:'a'}, id, -1)).toBe('/videos/a?playlist=' + id);
    expect(playlistVideoRoute({id:'a'}, id, Infinity)).toBe('/videos/a?playlist=' + id);
  });
  it('skips unavailable and duplicate videos and respects sequence boundaries', () => {
    const videos = [video('a'), video('hidden', false), video('b'), video('b'), video('c')];
    expect(getPlaylistSequence(videos, 'b')).toMatchObject({position:2,total:3,previous:{video_id:'a'},next:{video_id:'c'}});
    expect(getPlaylistSequence(videos, 'a')?.previous).toBeUndefined();
    expect(getPlaylistSequence(videos, 'c')?.next).toBeUndefined();
    expect(getPlaylistSequence(videos, 'unknown')).toBeUndefined();
  });
});
