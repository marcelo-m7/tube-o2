import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import type { VideoSubmission } from '@/entities/video_submission/video_submission.types';
import Submissions from './Submissions';

const useAuthMock = vi.fn();
const useVideoSubmissionsMock = vi.fn();
const useRecentVideoSubmissionsMock = vi.fn();
const startVideoSubmissionProcessingMock = vi.fn();

vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => useAuthMock(),
}));

vi.mock('@/features/video-submissions/queries/useVideoSubmissions', () => ({
  startVideoSubmissionProcessing: (...args: unknown[]) => startVideoSubmissionProcessingMock(...args),
  useVideoSubmissions: (ids: string[]) => useVideoSubmissionsMock(ids),
  useRecentVideoSubmissions: (limit: number, enabled: boolean) => useRecentVideoSubmissionsMock(limit, enabled),
}));

const baseSubmission: Partial<VideoSubmission> = {
  user_id: 'user-1',
  status: 'pending',
  duplicate_video_id: null,
  recoverable: false,
  processing_started_at: null,
  completed_at: null,
  error_message: null,
  metadata: {},
};

function makeSubmission(partial: Partial<VideoSubmission>): VideoSubmission {
  return {
    ...(baseSubmission as VideoSubmission),
    ...partial,
  };
}

describe('Submissions page', () => {
  beforeEach(() => {
    startVideoSubmissionProcessingMock.mockReset();
    startVideoSubmissionProcessingMock.mockResolvedValue({});

    useAuthMock.mockReturnValue({
      user: { id: 'user-1', email: 'user@example.com' },
      loading: false,
    });

    useVideoSubmissionsMock.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    useRecentVideoSubmissionsMock.mockReturnValue({
      data: [
        makeSubmission({
          id: 's-1',
          youtube_id: 'playlist-video',
          youtube_url: 'https://www.youtube.com/watch?v=playlistvideo',
          video_id: 'video-1',
          created_at: '2026-06-07T10:00:00.000Z',
          status: 'processing',
          metadata: {
            source: 'youtube_playlist_import',
            youtube_playlist_list: 'PL-123',
            youtube_playlist_url: 'https://www.youtube.com/playlist?list=PL-123',
          },
        }),
        makeSubmission({
          id: 's-2',
          youtube_id: 'single-video',
          youtube_url: 'https://www.youtube.com/watch?v=singlevideo',
          video_id: 'video-2',
          created_at: '2026-06-07T09:00:00.000Z',
          status: 'success',
        }),
        makeSubmission({
          id: 's-3',
          youtube_id: 'failed-video',
          youtube_url: 'https://www.youtube.com/watch?v=failedvideo',
          video_id: 'video-3',
          created_at: '2026-06-07T08:00:00.000Z',
          status: 'failed',
          error_message: 'classification failed',
        }),
      ],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  });

  it('offers a first contribution when the loaded history is empty', () => {
    useRecentVideoSubmissionsMock.mockReturnValue({data:[],isLoading:false,isError:false,refetch:vi.fn()});
    renderWithProviders(<Submissions />, {route:'/submissions'});
    expect(screen.getByText('No submissions yet')).toBeInTheDocument();
    expect(screen.queryByText(/no submissions match your filters/i)).not.toBeInTheDocument();
  });

  it('clears both filters without creating a false empty history', async () => {
    renderWithProviders(<Submissions />, {route:'/submissions?type=playlist&status=failed'});
    expect(screen.getByText(/no submissions match your filters/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button',{name:'Clear'}));
    await waitFor(()=>expect(screen.getByText('single-video')).toBeInTheDocument());
  });

  it('renders submissions and filter controls', () => {
    renderWithProviders(<Submissions />, { route: '/submissions' });

    expect(screen.getByRole('heading', { name: /imports/i })).toBeInTheDocument();
    expect(screen.getAllByText(/playlist-video/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/single-video/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/failed-video/i).length).toBeGreaterThan(0);

    expect(screen.getByRole('button', { name: /all types/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /playlist imports/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /single submissions/i })).toBeInTheDocument();
  });

  it('labels ready and failed counts accurately', () => {
    const recent = useRecentVideoSubmissionsMock();
    useRecentVideoSubmissionsMock.mockReturnValue({
      ...recent,
      data: [
        ...recent.data,
        makeSubmission({ id: 's-4', youtube_id: 'duplicate-video', status: 'duplicate' }),
      ],
    });

    renderWithProviders(<Submissions />, { route: '/submissions' });

    expect(screen.getByText('Ready', { selector: 'p' }).parentElement).toHaveTextContent(/Ready\s*2/);
    expect(screen.getByText('Needs attention', { selector: 'p' }).parentElement).toHaveTextContent(/Needs attention\s*1/);
  });

  it('shows a recent submissions error even without focused ids', () => {
    useRecentVideoSubmissionsMock.mockReturnValue({
      data: [],
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    });

    renderWithProviders(<Submissions />, { route: '/submissions' });

    expect(screen.getByText('Could not load import progress')).toBeInTheDocument();
    expect(screen.queryByText(/no submissions match your filters/i)).not.toBeInTheDocument();
  });

  it('keeps overview counts stable when filtering the list', async () => {
    renderWithProviders(<Submissions />, { route: '/submissions' });
    await userEvent.setup().click(screen.getByRole('button', { name: /playlist imports/i }));
    expect(screen.getByText('Ready', {selector:'p'}).parentElement).toHaveTextContent(/Ready\s*1/);
    expect(screen.getByText('Found', {selector:'p'}).parentElement).toHaveTextContent(/Found\s*3/);
    expect(screen.getAllByText('playlist-video')).toHaveLength(1);
  });

  it('does not present zero counts when the source query fails', () => {
    useRecentVideoSubmissionsMock.mockReturnValue({data:[],isLoading:false,isError:true,refetch:vi.fn()});
    renderWithProviders(<Submissions />, {route:'/submissions'});
    expect(screen.getByText('Ready',{selector:'p'}).parentElement).toHaveTextContent('—');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('does not report a batch as finished when requested records are missing', () => {
    useVideoSubmissionsMock.mockReturnValue({data:[makeSubmission({id:'s-1',youtube_id:'batch-video',status:'success'})],isLoading:false,isError:false,refetch:vi.fn()});
    renderWithProviders(<Submissions />, {route:'/submissions?ids=s-1,s-4&found=2&created=0&existing=2'});
    expect(screen.getByText('1 records awaiting confirmation.')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow','50');
    expect(screen.getByText('Ready',{selector:'p'}).parentElement).toHaveTextContent('—');
  });

  it('does not automatically retry recoverable errors on page load', () => {
    useVideoSubmissionsMock.mockReturnValue({data:[makeSubmission({id:'s-4',youtube_id:'retry-video',video_id:'video-4',youtube_url:'https://youtu.be/fe7J3lW3B2Q',status:'recoverable_error'})],isLoading:false,isError:false,refetch:vi.fn()});
    renderWithProviders(<Submissions />, {route:'/submissions?ids=s-4'});
    expect(startVideoSubmissionProcessingMock).not.toHaveBeenCalled();
  });

  it('filters by type and status', async () => {
    const user = userEvent.setup();

    renderWithProviders(<Submissions />, { route: '/submissions' });

    await user.click(screen.getByRole('button', { name: /playlist imports/i }));
    expect(screen.getByRole('button', { name: /playlist imports/i })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /all types/i })).toHaveAttribute('aria-pressed', 'false');

    await waitFor(() => {
      expect(screen.getAllByText(/playlist-video/i).length).toBeGreaterThan(0);
      expect(screen.queryByText(/single-video/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/failed-video/i)).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /all types/i }));
    await user.click(screen.getByRole('button', { name: /needs attention/i }));

    await waitFor(() => {
      expect(screen.getByText(/failed-video/i)).toBeInTheDocument();
      expect(screen.queryByText(/playlist-video/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/single-video/i)).not.toBeInTheDocument();
    });
  });

  it('allows retrying a failed analysis from submissions list', async () => {
    const user = userEvent.setup();

    renderWithProviders(<Submissions />, { route: '/submissions' });

    const retryButtons = screen.getAllByRole('button', { name: /try again/i });
    await user.click(retryButtons[0]);

    await waitFor(() => {
      expect(startVideoSubmissionProcessingMock).toHaveBeenCalledWith({
        submissionId: 's-3',
        videoId: 'video-3',
        youtubeUrl: 'https://www.youtube.com/watch?v=failedvideo',
      });
    });
  });
});
