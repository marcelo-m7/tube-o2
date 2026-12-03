import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { PlaylistPlayerContext } from './PlaylistPlayerContext';

const mocks = vi.hoisted(() => ({ playlist: vi.fn(), videos: vi.fn() }));
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock('../queries/usePlaylists', () => ({ usePlaylistById: () => mocks.playlist() }));
vi.mock('../queries/usePlaylistVideos', () => ({ usePlaylistVideos: (id: string | undefined) => mocks.videos(id) }));
vi.mock('../queries/usePlaylistCollaborators', () => ({ usePlaylistCollaborators: () => ({ data: [], isLoading: false }) }));
vi.mock('../queries/usePlaylistProgress', () => ({
  usePlaylistProgress: () => ({ data: [], isLoading: false, isError: false }),
  useMarkVideoWatched: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('../usePlaylistUtils', () => ({ useCanEditPlaylist: () => false }));

const playlistId = 'c0d49b8f-59e1-4fa2-a7aa-5a4a59e78db9';
const playlist = { id: playlistId, name: 'Internet classics', is_public: true, is_ordered: false, author_id: 'owner', metadata: {} };
const entries = ['first', 'second', 'third'].map(id => ({
  video_id: id, video: { id, slug: id, title: 'Episode ' + id, thumbnail_url: null, duration_seconds: 125 },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.playlist.mockReturnValue({ data: playlist, isLoading: false });
  mocks.videos.mockReturnValue({ data: entries, isLoading: false, isError: false });
});

describe('watch sequence navigation', () => {
  it('previews adjacent videos with context-preserving links and known duration', () => {
    renderWithProviders(<PlaylistPlayerContext playlistId={playlistId} videoId="second" />);
    const nav = screen.getByRole('navigation', { name: 'Playlist sequence' });
    expect(within(nav).getByRole('link', { name: /previous video.*episode first/i })).toHaveAttribute('href', '/videos/first?playlist=' + playlistId);
    expect(within(nav).getByRole('link', { name: /next video.*episode third/i })).toHaveAttribute('href', '/videos/third?playlist=' + playlistId);
    expect(within(nav).getByText('2:05')).toBeInTheDocument();
    expect(screen.getByText('Video 2 of 3')).toBeInTheDocument();
  });

  it('offers contextual chapter links for the current TV video only', () => {
    const youtubeId = '7rDZg6_7sWY';
    mocks.playlist.mockReturnValue({ data: { ...playlist, metadata: { section: 'tv-tube', chapters_by_video: {
      [youtubeId]: [{ start_seconds: 45, title: 'Second chapter' }, { start_seconds: 0, title: 'Opening' }, { start_seconds: 125, title: 'Invalid end' }],
      abcdefghijk: [{ start_seconds: 5, title: 'Another video' }],
    } } }, isLoading: false });
    mocks.videos.mockReturnValue({ data: entries.map(entry => entry.video_id === 'second'
      ? { ...entry, video: { ...entry.video, youtube_id: youtubeId } } : entry), isLoading: false, isError: false });
    renderWithProviders(<PlaylistPlayerContext playlistId={playlistId} videoId="second" />);
    expect(screen.getByText('Video chapters')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /opening/i })).toHaveAttribute('href', '/videos/second?playlist=' + playlistId);
    expect(screen.getByRole('link', { name: /second chapter/i })).toHaveAttribute('href', '/videos/second?playlist=' + playlistId + '&t=45');
    expect(screen.queryByText('Invalid end')).not.toBeInTheDocument();
    expect(screen.queryByText('Another video')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /next video.*episode third/i })).toBeInTheDocument();
  });

  it('returns to the collection at the end rather than suggesting a nonexistent next episode', () => {
    renderWithProviders(<PlaylistPlayerContext playlistId={playlistId} videoId="third" />);
    expect(screen.queryByRole('link', { name: /next video/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return to playlist' })).toHaveAttribute('href', '/playlists/' + playlistId);
  });

  it('does not request or expose the sequence of a private collection to an anonymous viewer', () => {
    mocks.playlist.mockReturnValue({ data: { ...playlist, is_public: false }, isLoading: false });
    renderWithProviders(<PlaylistPlayerContext playlistId={playlistId} videoId="second" />);
    expect(mocks.videos).toHaveBeenCalledWith(undefined);
    expect(screen.queryByRole('navigation', { name: 'Playlist sequence' })).not.toBeInTheDocument();
  });
});
