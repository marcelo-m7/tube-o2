import { describe, expect, it } from 'vitest';
import type { PlaylistProgress, PlaylistVideo } from '@/entities/playlist/playlist.types';
import { summarizePlaylistProgress, canViewPlaylist } from './learningProgress';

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
