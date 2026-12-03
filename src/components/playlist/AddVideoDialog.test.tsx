import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { AddVideoDialog } from './AddVideoDialog';

const { useVideosMock, mutateAsync, refetch } = vi.hoisted(() => ({
  useVideosMock: vi.fn(),
  mutateAsync: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock('@/features/videos/queries/useVideos', () => ({ useVideos: useVideosMock }));
vi.mock('@/features/playlists', () => ({
  useAddVideoToPlaylist: () => ({ mutateAsync, isPending: false }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mutateAsync.mockResolvedValue({});
  useVideosMock.mockReturnValue({
    data: [{ id: 'video-1', title: 'Example video', channel_name: 'Example channel' }],
    isLoading: false, isError: false, refetch,
  });
});

describe('AddVideoDialog', () => {
  it('marks a successful addition immediately without waiting for new props', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AddVideoDialog playlistId="playlist-1" existingVideos={[]} />);
    await user.click(screen.getByRole('button', { name: /add videos/i }));
    await user.click(screen.getByRole('button', { name: 'Add: Example video' }));
    expect(await screen.findByRole('button', { name: 'Added: Example video' })).toBeDisabled();
    expect(mutateAsync).toHaveBeenCalledExactlyOnceWith({ playlistId: 'playlist-1', videoId: 'video-1' });
  });

  it('offers retry on failed search rather than an empty result', async () => {
    useVideosMock.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch });
    const user = userEvent.setup();
    renderWithProviders(<AddVideoDialog playlistId="playlist-1" existingVideos={[]} />);
    await user.click(screen.getByRole('button', { name: /add videos/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Error loading videos');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it('keeps failed additions available for retry', async () => {
    mutateAsync.mockRejectedValueOnce(new Error('Unavailable'));
    const user = userEvent.setup();
    renderWithProviders(<AddVideoDialog playlistId="playlist-1" existingVideos={[]} />);
    await user.click(screen.getByRole('button', { name: /add videos/i }));
    await user.click(screen.getByRole('button', { name: 'Add: Example video' }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledOnce());
    await user.click(screen.getByRole('button', { name: 'Add: Example video' }));
    expect(await screen.findByRole('button', { name: 'Added: Example video' })).toBeDisabled();
    expect(mutateAsync).toHaveBeenCalledTimes(2);
  });
});
