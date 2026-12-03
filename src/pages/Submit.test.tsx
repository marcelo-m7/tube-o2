import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Submit from './Submit';
import { renderWithProviders } from '@/shared/test/renderWithProviders';

const navigateMock = vi.fn();

const useAuthMock = vi.fn();
const useCategoriesMock = vi.fn();
const useYouTubeMetadataMock = vi.fn();
const mutateAsyncMock = vi.fn();
const useSubmitVideoMock = vi.fn();
const useEditablePlaylistsMock = vi.fn();
const useAddVideoToPlaylistMock = vi.fn();
const addToPlaylistMock = vi.fn();
const useProfileByIdMock = vi.fn();

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => useAuthMock(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock('@/features/categories/queries/useCategories', () => ({
  useCategories: () => useCategoriesMock(),
}));

vi.mock('@/features/submit/useYouTubeMetadata', () => ({
  useYouTubeMetadata: (url: string) => useYouTubeMetadataMock(url),
}));

vi.mock('@/features/submit/useSubmitVideo', () => ({
  useSubmitVideo: () => useSubmitVideoMock(),
}));

vi.mock('@/features/profile/queries/useProfile', () => ({
  useProfileById: (id?: string) => useProfileByIdMock(id),
}));

vi.mock('@/features/playlists', () => ({
  useEditablePlaylists: () => useEditablePlaylistsMock(),
  useAddVideoToPlaylist: () => useAddVideoToPlaylistMock(),
}));

beforeEach(() => {
  navigateMock.mockReset();
  mutateAsyncMock.mockReset();
  useAuthMock.mockReturnValue({ user: { id: 'user-1' }, loading: false });
  useCategoriesMock.mockReturnValue({ data: [], isLoading: false });
  useSubmitVideoMock.mockReturnValue({ mutateAsync: mutateAsyncMock, isPending: false });
  useEditablePlaylistsMock.mockReturnValue({ data: [], isLoading: false });
  addToPlaylistMock.mockReset();
  useAddVideoToPlaylistMock.mockReturnValue({ mutateAsync: addToPlaylistMock, isPending: false });
  localStorage.removeItem('redirectAfterLogin');
  useProfileByIdMock.mockReturnValue({ data: null, isLoading: false, isError: false });
  mutateAsyncMock.mockResolvedValue({
    status: 'processing',
    videoId: 'video-1',
    submissionId: 'submission-1',
  });
});

describe('Submit page', () => {
  it('autofocuses the youtube url field', () => {
    useYouTubeMetadataMock.mockReturnValue({
      metadata: null,
      isLoading: false,
      error: null,
    });

    renderWithProviders(<Submit />);

    const youtubeInput = screen.getByLabelText(/youtube url/i);
    expect(youtubeInput).toHaveFocus();
  });

  it('shows validation errors for invalid input', async () => {
    useYouTubeMetadataMock.mockReturnValue({
      metadata: {
        videoId: 'abc123DEF45',
        title: 'Learning React',
        channelName: 'Test Curator',
        thumbnailUrl: 'https://example.com/thumb.jpg',
        description: 'React basics',
      },
      isLoading: false,
      error: null,
    });

    renderWithProviders(<Submit />);

    const user = userEvent.setup();

    const youtubeInput = screen.getByLabelText(/youtube url/i);
    await user.type(youtubeInput, 'https://example.com');

    const form = youtubeInput.closest('form');
    if (!form) throw new Error('Submit form not found');
    await user.click(within(form).getByRole('button', { name: /submit video/i }));

    expect(await screen.findByText('Only YouTube URLs are accepted')).toBeInTheDocument();
    expect(mutateAsyncMock).not.toHaveBeenCalled();
  });

  it('submits the form and calls the mutation', async () => {
    useYouTubeMetadataMock.mockReturnValue({
      metadata: {
        videoId: 'abc123DEF45',
        title: 'Learning React',
        channelName: 'Test Curator',
        thumbnailUrl: 'https://example.com/thumb.jpg',
        description: 'React basics',
      },
      isLoading: false,
      error: null,
    });

    renderWithProviders(<Submit />);

    const user = userEvent.setup();

    const youtubeInput = screen.getByLabelText(/youtube url/i);
    fireEvent.change(youtubeInput, {
      target: { value: 'https://www.youtube.com/watch?v=abc123DEF45' },
    });

    expect(youtubeInput).toHaveValue('https://www.youtube.com/watch?v=abc123DEF45');

    const form = youtubeInput.closest('form');
    if (!form) throw new Error('Submit form not found');
    await user.click(within(form).getByRole('button', { name: /submit video/i }));

    await waitFor(() => {
      expect(mutateAsyncMock).toHaveBeenCalled();
    });

    expect(mutateAsyncMock).toHaveBeenCalledWith(
      expect.objectContaining({
        youtubeUrl: 'https://www.youtube.com/watch?v=abc123DEF45',
        userId: 'user-1',
      }),
    );
    expect(mutateAsyncMock).toHaveBeenCalledWith(
      expect.not.objectContaining({
        language: expect.anything(),
      }),
    );
    expect(navigateMock).toHaveBeenCalledWith('/submit/status/submission-1');
  });

  it('submits a valid shared URL even when the preview fails', async () => {
    useYouTubeMetadataMock.mockReturnValue({metadata: null, isLoading: false, error: 'Preview unavailable'});
    renderWithProviders(<Submit />);
    const input = screen.getByLabelText(/youtube url/i);
    fireEvent.change(input,{target:{value:'https://youtu.be/fe7J3lW3B2Q?si=0euoLmr4N6mg3KR8e'}});
    const form = input.closest('form');
    if (!form) throw new Error('Submit form not found');
    await userEvent.setup().click(within(form).getByRole('button',{name:/submit video/i}));
    await waitFor(()=>expect(mutateAsyncMock).toHaveBeenCalledWith(expect.objectContaining({youtubeUrl:'https://youtu.be/fe7J3lW3B2Q?si=0euoLmr4N6mg3KR8e',userId:'user-1'})));
    expect(navigateMock).toHaveBeenCalledWith('/submit/status/submission-1');
  });

  it('submits the form when pressing enter on youtube url field', async () => {
    useYouTubeMetadataMock.mockReturnValue({
      metadata: {
        videoId: 'abc123DEF45',
        title: 'Learning React',
        channelName: 'Monynha',
        thumbnailUrl: 'https://example.com/thumb.jpg',
        description: 'React basics',
      },
      isLoading: false,
      error: null,
    });

    renderWithProviders(<Submit />);

    const user = userEvent.setup();
    const youtubeInput = screen.getByLabelText(/youtube url/i);

    fireEvent.change(youtubeInput, {
      target: { value: 'https://www.youtube.com/watch?v=abc123DEF45' },
    });

    await user.type(youtubeInput, '{enter}');

    await waitFor(() => {
      expect(mutateAsyncMock).toHaveBeenCalled();
    });
  });

  it('does not ask for a manual language during initial submit', () => {
    useYouTubeMetadataMock.mockReturnValue({
      metadata: null,
      isLoading: false,
      error: null,
    });

    renderWithProviders(<Submit />);

    expect(screen.queryByText('Video Language')).not.toBeInTheDocument();
    expect(screen.getByText('The video language will be detected automatically during processing.')).toBeInTheDocument();
  });

  it('does not ask for metadata the import service does not persist', () => {
    useYouTubeMetadataMock.mockReturnValue({ metadata:null, isLoading:false, error:null });
    renderWithProviders(<Submit />);
    expect(screen.queryByLabelText('Description (optional)')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Category (optional)')).not.toBeInTheDocument();
  });

  it('prevents duplicate submission while the first request is pending', async () => {
    useYouTubeMetadataMock.mockReturnValue({ metadata:null, isLoading:false, error:null });
    let resolve!: (value: {status:string;videoId:string;submissionId:string}) => void;
    mutateAsyncMock.mockReturnValue(new Promise(res => {resolve=res;}));
    renderWithProviders(<Submit />);
    const input=screen.getByLabelText(/youtube url/i);
    fireEvent.change(input,{target:{value:'https://youtu.be/fe7J3lW3B2Q'}});
    const form=input.closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(()=>expect(mutateAsyncMock).toHaveBeenCalledTimes(1));
    resolve({status:'processing',videoId:'video-1',submissionId:'submission-1'});
    await waitFor(()=>expect(navigateMock).toHaveBeenCalledWith('/submit/status/submission-1'));
  });

  it('opens the successful submission status even if collection association fails', async () => {
    useYouTubeMetadataMock.mockReturnValue({ metadata:null, isLoading:false, error:null });
    useEditablePlaylistsMock.mockReturnValue({ data:[{id:'collection-1',name:'My collection'}], isLoading:false, isError:false });
    addToPlaylistMock.mockRejectedValue(new Error('Collection unavailable'));
    renderWithProviders(<Submit />);
    fireEvent.change(screen.getByLabelText(/youtube url/i),{target:{value:'https://youtu.be/fe7J3lW3B2Q'}});
    fireEvent.change(screen.getByLabelText('Collection (optional)'),{target:{value:'collection-1'}});
    fireEvent.submit(screen.getByLabelText(/youtube url/i).closest('form')!);
    await waitFor(()=>expect(navigateMock).toHaveBeenCalledWith('/submit/status/submission-1',{state:{collectionDeferred:true}}));
    expect(addToPlaylistMock).toHaveBeenCalledWith({playlistId:'collection-1',videoId:'video-1'});
    expect(mutateAsyncMock).toHaveBeenCalledTimes(1);
  });

  it('redirects to auth when user is not authenticated', async () => {
    useAuthMock.mockReturnValue({ user: null, loading: false });
    useYouTubeMetadataMock.mockReturnValue({ metadata: null, isLoading: false, error: null });

    renderWithProviders(<Submit />);

    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith('/auth');
      expect(localStorage.getItem('redirectAfterLogin')).toBe('/submit');
    });
  });
});
