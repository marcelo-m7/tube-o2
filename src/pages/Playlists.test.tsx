import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link } from 'react-router-dom';
import Playlists from './Playlists';
import { renderWithProviders } from '@/shared/test/renderWithProviders';

const usePlaylistsMock = vi.fn();
const useAuthMock = vi.fn();
const useCoursePlaylistSummaryMock = vi.fn();

vi.mock('@/features/playlists/queries/usePlaylists', () => ({
  usePlaylists: () => usePlaylistsMock(),
}));

vi.mock('@/features/courses/queries/useCoursePlaylists', () => ({
  useCoursePlaylistSummary: () => useCoursePlaylistSummaryMock(),
}));

vi.mock('@/features/playlists', () => ({
  usePlaylistVideos: () => ({ data: [], isLoading: false }),
  usePlaylistProgress: () => ({ data: [], isLoading: false }),
  useCreatePlaylist: () => ({ mutateAsync: vi.fn(async (payload: unknown) => {
      let name = 'Playlist';
      if (payload && typeof payload === 'object') {
        const p = payload as Record<string, unknown>;
        if (typeof p.name === 'string') {
          name = p.name;
        }
      }
      return { id: 'playlist-1', name };
    }) }),
  useAddVideoToPlaylist: () => ({ mutateAsync: vi.fn(async () => ({}) ) }),
}));

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => useAuthMock(),
}));

beforeEach(() => {
  useAuthMock.mockReturnValue({ user: null });
  useCoursePlaylistSummaryMock.mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
  });
  usePlaylistsMock.mockReturnValue({
    data: [
      {
        id: 'playlist-1',
        name: 'Frontend Basics',
        slug: 'frontend-basics',
        description: null,
        author_id: 'user-1',
        thumbnail_url: null,
        course_code: null,
        unit_code: null,
        language: 'en',
        is_public: true,
        is_ordered: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
    isLoading: false,
    isError: false,
  });
});

describe('Playlists page', () => {
  it('honors theme deep links and changes filters when navigating on the same page', async () => {
    usePlaylistsMock.mockReturnValue({data:[
      {id:'humor',name:'Quinta Categoria',tags:['humor'],is_ordered:false,is_public:true,video_count:10},
      {id:'cinema',name:'Curtas brasileiros',tags:['cinema'],is_ordered:false,is_public:true,video_count:5},
    ],isLoading:false,isError:false});
    renderWithProviders(<><Link to="/playlists?type=collection&theme=cinema">Open film selection</Link><Playlists/></>,{route:'/playlists?type=collection&theme=humor'});
    expect(screen.getByText('Quinta Categoria')).toBeInTheDocument();
    expect(screen.queryByText('Curtas brasileiros')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('link',{name:'Open film selection'}));
    expect(screen.getByText('Curtas brasileiros')).toBeInTheDocument();
    expect(screen.queryByText('Quinta Categoria')).not.toBeInTheDocument();
  });
  it('keeps search available while a collection query is loading', () => {
    usePlaylistsMock.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    renderWithProviders(<Playlists />);
    expect(screen.getByRole('searchbox', {name: /search playlists/i})).toBeInTheDocument();
  });
  it('renders playlists from the hook', () => {
    renderWithProviders(<Playlists />);

    expect(screen.getByText('Frontend Basics')).toBeInTheDocument();
  });
});
