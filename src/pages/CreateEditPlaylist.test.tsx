import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import CreateEditPlaylist from './CreateEditPlaylist';
import { renderWithProviders } from '@/shared/test/renderWithProviders';

const useAuthMock = vi.fn();
const useCurrentUserProfileMock = vi.fn();
const usePlaylistByIdMock = vi.fn();
const useCreatePlaylistMock = vi.fn();
const useUpdatePlaylistMock = vi.fn();
const createPlaylistMutateAsyncMock = vi.fn();
const updatePlaylistMutateAsyncMock = vi.fn();

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => useAuthMock(),
}));

vi.mock('@/components/layout/Header', () => ({
  Header: () => <header />,
}));

vi.mock('@/components/layout/Footer', () => ({
  Footer: () => <footer />,
}));

vi.mock('@/features/profile/queries/useProfile', () => ({
  useCurrentUserProfile: () => useCurrentUserProfileMock(),
}));

vi.mock('@/features/playlists/queries/usePlaylists', () => ({
  usePlaylistById: () => usePlaylistByIdMock(),
  useCreatePlaylist: () => useCreatePlaylistMock(),
  useUpdatePlaylist: () => useUpdatePlaylistMock(),
}));

beforeEach(() => {
  useAuthMock.mockReturnValue({ user: { id: 'user-1' }, loading: false });
  useCurrentUserProfileMock.mockReturnValue({
    data: { id: 'user-1', role: 'user' },
    isLoading: false,
  });
  usePlaylistByIdMock.mockReturnValue({
    data: null,
    isLoading: false,
    isError: false,
  });
  useCreatePlaylistMock.mockReturnValue({
    mutateAsync: createPlaylistMutateAsyncMock,
    isPending: false,
  });
  useUpdatePlaylistMock.mockReturnValue({
    mutateAsync: updatePlaylistMutateAsyncMock,
    isPending: false,
  });
  createPlaylistMutateAsyncMock.mockReset();
  createPlaylistMutateAsyncMock.mockResolvedValue({ id: 'playlist-1' });
  updatePlaylistMutateAsyncMock.mockReset();
  updatePlaylistMutateAsyncMock.mockResolvedValue({ id: 'playlist-1' });
});

describe('CreateEditPlaylist page', () => {
  it('hides the FACODI learning path option for a regular profile', () => {
    renderWithProviders(<CreateEditPlaylist />, { route: '/playlists/new' });

    expect(screen.getByText('Collection')).toBeInTheDocument();
    expect(screen.queryByText('Learning Path')).not.toBeInTheDocument();
  });

  it('shows the FACODI learning path option for an editor profile', () => {
    useCurrentUserProfileMock.mockReturnValue({
      data: { id: 'user-1', role: 'editor' },
      isLoading: false,
    });

    renderWithProviders(<CreateEditPlaylist />, { route: '/playlists/new' });

    expect(screen.getByText('Collection')).toBeInTheDocument();
    expect(screen.getByText('Learning Path')).toBeInTheDocument();
  });

  it('creates only a regular collection payload for a regular profile', async () => {
    renderWithProviders(<CreateEditPlaylist />, { route: '/playlists/new' });

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/playlist name/i), 'Regular Collection');
    await user.click(screen.getByRole('button', { name: /create playlist/i }));

    await waitFor(() => {
      expect(createPlaylistMutateAsyncMock).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Regular Collection',
          slug: 'regular-collection',
          is_ordered: false,
          course_code: null,
          unit_code: null,
        }),
      );
    });
  });

  it('clears invalid hidden academic fields when switching back to a collection', async () => {
    useCurrentUserProfileMock.mockReturnValue({
      data: { id: 'user-1', role: 'editor' },
      isLoading: false,
    });
    renderWithProviders(<CreateEditPlaylist />, { route: '/playlists/new' });

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/playlist name/i), 'Converted collection');
    await user.click(screen.getByRole('radio', { name: 'Learning Path' }));
    await user.type(screen.getByLabelText(/course code/i), 'C'.repeat(51));
    await user.type(screen.getByLabelText(/unit code/i), 'U'.repeat(51));
    await user.click(screen.getByRole('button', { name: /create playlist/i }));
    expect(await screen.findByText('Course code cannot exceed 50 characters')).toBeInTheDocument();
    expect(createPlaylistMutateAsyncMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('radio', { name: 'Collection' }));
    expect(screen.queryByLabelText(/course code/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /create playlist/i }));
    await waitFor(() => expect(createPlaylistMutateAsyncMock).toHaveBeenCalledWith(
      expect.objectContaining({ is_ordered: false, course_code: null, unit_code: null }),
    ));
  });

  it('preserves legacy academic codes when the collection type is not changed', async () => {
    useCurrentUserProfileMock.mockReturnValue({
      data: { id: 'user-1', role: 'editor' },
      isLoading: false,
    });
    usePlaylistByIdMock.mockReturnValue({
      data: {
        id: 'playlist-1', name: 'Legacy collection', slug: 'legacy-collection',
        language: 'pt', is_public: true, is_ordered: false,
        course_code: 'FACODI-101', unit_code: 'INTRO',
      },
      isLoading: false,
      isError: false,
    });
    renderWithProviders(
      <Routes><Route path="/playlists/:playlistId/edit" element={<CreateEditPlaylist />} /></Routes>,
      { route: '/playlists/playlist-1/edit' },
    );
    const user = userEvent.setup();
    expect(screen.getByLabelText(/course code/i)).toHaveValue('FACODI-101');
    await user.click(screen.getByRole('button', { name: /save playlist/i }));
    await waitFor(() => expect(updatePlaylistMutateAsyncMock).toHaveBeenCalledWith(
      expect.objectContaining({ is_ordered: false, course_code: 'FACODI-101', unit_code: 'INTRO' }),
    ));
  });

  it.each(['https://images.example/new-cover.webp', ''])('saves or clears a TV cover independently of its thumbnail (%s)', async (cover) => {
    const thumbnail = 'https://images.example/original.jpg';
    const metadata = { section: 'tv-tube', series: 'TV Example', season: 2, tv_cover_url: 'https://images.example/old.webp' };
    usePlaylistByIdMock.mockReturnValue({
      data: {
        id: 'playlist-1', name: 'TV Example', slug: 'tv-example', language: 'pt',
        is_public: true, is_ordered: false, thumbnail_url: thumbnail, metadata,
      },
      isLoading: false,
      isError: false,
    });
    renderWithProviders(
      <Routes><Route path="/playlists/:playlistId/edit" element={<CreateEditPlaylist />} /></Routes>,
      { route: '/playlists/playlist-1/edit' },
    );

    const user = userEvent.setup();
    const input = screen.getByLabelText('Cover image URL');
    expect(input).toHaveValue(metadata.tv_cover_url);
    await user.clear(input);
    if (cover) await user.type(input, cover);
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(updatePlaylistMutateAsyncMock).toHaveBeenCalledWith(expect.objectContaining({
      thumbnail_url: thumbnail,
      expectedMetadata: metadata,
      metadata: { section: 'tv-tube', series: 'TV Example', season: 2, ...(cover ? { tv_cover_url: cover } : {}) },
    }));
  });

  it('preserves the original slug when editing the collection name', async () => {
    usePlaylistByIdMock.mockReturnValue({ data:{id:'playlist-1',name:'Original title',slug:'established-slug',language:'pt',is_public:true,is_ordered:false},isLoading:false,isError:false });
    renderWithProviders(<Routes><Route path="/playlists/:playlistId/edit" element={<CreateEditPlaylist />} /></Routes>,{route:'/playlists/playlist-1/edit'});
    const user = userEvent.setup();
    const name=screen.getByLabelText(/playlist name/i);
    await user.clear(name);
    await user.type(name,'Updated collection');
    expect(screen.getByLabelText(/playlist slug/i)).toHaveValue('established-slug');
    expect(screen.getByRole('heading',{name:'Updated collection'})).toBeInTheDocument();
    await user.click(screen.getByRole('button',{name:/save playlist/i}));
    await waitFor(()=>expect(updatePlaylistMutateAsyncMock).toHaveBeenCalledWith(expect.objectContaining({name:'Updated collection',slug:'established-slug'})));
  });

  it('retains unsaved edits after a background refetch', async () => {
    const original = {id:'playlist-1',name:'Original title',slug:'established-slug',language:'pt',is_public:true,is_ordered:false};
    usePlaylistByIdMock.mockReturnValue({data:original,isLoading:false,isError:false});
    const editor = <Routes><Route path="/playlists/:playlistId/edit" element={<CreateEditPlaylist />} /></Routes>;
    renderWithProviders(editor,{route:'/playlists/playlist-1/edit'});
    const user = userEvent.setup();
    const name=screen.getByLabelText(/playlist name/i);
    await user.clear(name);
    await user.type(name,'Unsaved title');
    usePlaylistByIdMock.mockReturnValue({data:{...original,name:'Updated from server'},isLoading:false,isError:false});
    await user.type(screen.getByLabelText(/^description$/i), "x");
    expect(screen.getByLabelText(/playlist name/i)).toHaveValue('Unsaved title');
  });

  it('does not open a blank edit form when the collection is missing', () => {
    renderWithProviders(<Routes><Route path="/playlists/:playlistId/edit" element={<CreateEditPlaylist />} /></Routes>,{route:'/playlists/playlist-1/edit'});
    expect(screen.getByText('Error loading playlist')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:/save playlist/i})).not.toBeInTheDocument();
  });

  it('blocks regular profiles from editing an existing FACODI playlist', () => {
    usePlaylistByIdMock.mockReturnValue({
      data: {
        id: 'playlist-1',
        name: 'FACODI Path',
        slug: 'facodi-path',
        description: null,
        thumbnail_url: null,
        course_code: 'FACODI-101',
        unit_code: 'INTRO',
        language: 'pt',
        is_public: true,
        is_ordered: true,
      },
      isLoading: false,
      isError: false,
    });

    renderWithProviders(
      <Routes>
        <Route path="/playlists/:playlistId/edit" element={<CreateEditPlaylist />} />
      </Routes>,
      { route: '/playlists/playlist-1/edit' },
    );

    expect(screen.getByText('Restricted area')).toBeInTheDocument();
    expect(screen.getByText('FACODI study playlists can only be created or edited by eligible profiles.')).toBeInTheDocument();
    expect(updatePlaylistMutateAsyncMock).not.toHaveBeenCalled();
  });
});
