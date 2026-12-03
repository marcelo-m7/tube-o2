import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SubmitStatus from './SubmitStatus';
import { renderWithProviders } from '@/shared/test/renderWithProviders';

const navigateMock = vi.fn();
const useAuthMock = vi.fn();
const useVideoSubmissionMock = vi.fn();
const useStartSubmissionProcessingMock = vi.fn();
const useLatestVideoAnalysisJobMock = vi.fn();
const useVideoByIdMock = vi.fn();
const startProcessingMock = vi.fn();
const refetchMock = vi.fn();

vi.mock('@/components/layout/MainLayout', () => ({
  MainLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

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

vi.mock('@/features/video-submissions/queries/useVideoSubmissions', () => ({
  useVideoSubmission: (id?: string) => useVideoSubmissionMock(id),
  useStartSubmissionProcessing: () => useStartSubmissionProcessingMock(),
}));

vi.mock('@/features/video-analysis/useVideoAnalysisJob', () => ({
  useLatestVideoAnalysisJob: () => useLatestVideoAnalysisJobMock(),
}));

vi.mock('@/features/videos/queries/useVideos', () => ({
  useVideoById: (id?: string) => useVideoByIdMock(id),
}));

const baseSubmission = {
  id: 'submission-1',
  user_id: 'user-1',
  video_id: 'video-1',
  duplicate_video_id: null,
  youtube_id: 'abc123DEF45',
  youtube_url: 'https://www.youtube.com/watch?v=abc123DEF45',
  status: 'processing',
  error_message: null,
  recoverable: false,
  metadata: null,
};

beforeEach(() => {
  navigateMock.mockReset();
  startProcessingMock.mockReset();
  refetchMock.mockReset();
  useLatestVideoAnalysisJobMock.mockReturnValue({ data: null, isLoading: false });
  useVideoByIdMock.mockImplementation((id?: string) => ({
    data: id ? { id, slug: id === 'existing-video-1' ? 'existing-video' : 'learning-react' } : null,
    isLoading: false,
  }));
  useAuthMock.mockReturnValue({ user: { id: 'user-1' }, loading: false });
  useVideoSubmissionMock.mockReturnValue({
    data: baseSubmission,
    isLoading: false,
    isError: false,
    refetch: refetchMock,
  });
  useStartSubmissionProcessingMock.mockReturnValue({
    mutate: startProcessingMock,
    isPending: false,
    isError: false,
    error: null,
  });
});

describe('SubmitStatus page', () => {
  it('offers query recovery instead of claiming a missing submission', async () => {
    useVideoSubmissionMock.mockReturnValue({data:null,isLoading:false,isError:true,refetch:refetchMock});
    renderWithProviders(<SubmitStatus />, {route:'/submit/status/submission-1'});
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load submission');
    expect(screen.queryByText('Submission not found')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button',{name:'Try again'}));
    expect(refetchMock).toHaveBeenCalledOnce();
    expect(startProcessingMock).not.toHaveBeenCalled();
  });

  it('distinguishes an absent submission from a failed request', () => {
    useVideoSubmissionMock.mockReturnValue({data:null,isLoading:false,isError:false,refetch:refetchMock});
    renderWithProviders(<SubmitStatus />, {route:'/submit/status/submission-1'});
    expect(screen.getByText('Submission not found')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Try again'})).not.toBeInTheDocument();
  });

  it('starts processing a pending submission', async () => {
    useVideoSubmissionMock.mockReturnValue({
      data: { ...baseSubmission, status: 'pending' },
      isLoading: false,
      isError: false,
      refetch: refetchMock,
    });

    renderWithProviders(<SubmitStatus />, { route: '/submit/status/submission-1' });

    await waitFor(() => {
      expect(startProcessingMock).toHaveBeenCalledWith({
        submissionId: 'submission-1',
        videoId: 'video-1',
        youtubeUrl: 'https://www.youtube.com/watch?v=abc123DEF45',
      });
    });
  });

  it('shows success with detected language and video link', () => {
    useVideoSubmissionMock.mockReturnValue({
      data: {
        ...baseSubmission,
        status: 'success',
        metadata: { detectedLanguage: 'pt', enrichmentId: 'enrichment-1' },
      },
      isLoading: false,
      isError: false,
      refetch: refetchMock,
    });

    renderWithProviders(<SubmitStatus />, { route: '/submit/status/submission-1' });

    expect(screen.getByText('Video ready')).toBeInTheDocument();
    expect(screen.getByText('Portuguese')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View video' })).toHaveAttribute('href', '/videos/learning-react');
    expect(startProcessingMock).not.toHaveBeenCalled();
  });

  it('shows fast curation and pending deep analysis when available', () => {
    useLatestVideoAnalysisJobMock.mockReturnValue({
      data: { id: 'job-1', status: 'pending', provider: 'v2' },
      isLoading: false,
    });
    useVideoSubmissionMock.mockReturnValue({
      data: {
        ...baseSubmission,
        status: 'success',
        metadata: {
          detectedLanguage: 'pt',
          enrichmentId: 'enrichment-1',
          enrichment: { provider: 'legacy_fast' },
          analysisJob: { id: 'job-1', status: 'pending', provider: 'v2' },
        },
      },
      isLoading: false,
      isError: false,
      refetch: refetchMock,
    });

    renderWithProviders(<SubmitStatus />, { route: '/submit/status/submission-1' });

    expect(screen.getByText('Fast curation complete')).toBeInTheDocument();
    expect(screen.getByText('Advanced analysis queued')).toBeInTheDocument();
  });

  it('shows the assigned playlist when assignment audit metadata is present', () => {
    useVideoSubmissionMock.mockReturnValue({
      data: {
        ...baseSubmission,
        status: 'success',
        metadata: {
          detectedLanguage: 'pt',
          enrichmentId: 'enrichment-1',
          analysis: {
            status: 'completed',
            summary: 'Aula sobre integrais e calculo vetorial.',
            semanticTags: ['integral', 'calculo'],
          },
          assignment: {
            assignedPlaylistId: 'playlist-math',
            decisionSource: 'deterministic',
            reason: 'Best compatible playlist selected by source and enrichment score',
            topCandidates: [
              {
                playlistId: 'playlist-math',
                name: 'Analise Matematica II - 1º Ano 2º Semestre - LESTI',
                score: 32,
              },
            ],
          },
        },
      },
      isLoading: false,
      isError: false,
      refetch: refetchMock,
    });

    renderWithProviders(<SubmitStatus />, { route: '/submit/status/submission-1' });

    expect(screen.getByText('Assigned playlist')).toBeInTheDocument();
    expect(screen.getAllByText('Analise Matematica II - 1º Ano 2º Semestre - LESTI')).toHaveLength(2);
    expect(screen.getByText('Best compatible playlist selected by source and enrichment score')).toBeInTheDocument();
    expect(screen.getByText('Video summary and tags')).toBeInTheDocument();
    expect(screen.getByText('Aula sobre integrais e calculo vetorial.')).toBeInTheDocument();
    expect(screen.getByText('integral')).toBeInTheDocument();
    expect(screen.getByText('Decision source: deterministic')).toBeInTheDocument();
    expect(screen.getByText('Evaluated candidates')).toBeInTheDocument();
    expect(screen.getByText('Score: 32')).toBeInTheDocument();
  });

  it('shows when no playlist was assigned after processing', () => {
    useVideoSubmissionMock.mockReturnValue({
      data: {
        ...baseSubmission,
        status: 'success',
        metadata: {
          detectedLanguage: 'pt',
          enrichmentId: 'enrichment-1',
          assignment: {
            assignedPlaylistId: null,
            reason: 'No playlist met the content adherence threshold',
            providerError: 'OpenAI quota exceeded',
            topCandidates: [],
          },
        },
      },
      isLoading: false,
      isError: false,
      refetch: refetchMock,
    });

    renderWithProviders(<SubmitStatus />, { route: '/submit/status/submission-1' });

    expect(screen.getByText('No playlist assigned')).toBeInTheDocument();
    expect(screen.getByText('No playlist met the content adherence threshold')).toBeInTheDocument();
    expect(screen.getByText('Classifier detail: OpenAI quota exceeded')).toBeInTheDocument();
  });


  it('shows processing stage, request id, and transcript summary metadata', () => {
    useVideoSubmissionMock.mockReturnValue({
      data: {
        ...baseSubmission,
        status: 'recoverable_error',
        error_message: 'Gemini request timeout after 30000ms',
        recoverable: true,
        metadata: {
          processing: {
            requestId: 'request-123',
            stage: 'transcription',
          },
          transcription: {
            status: 'completed',
            summary: 'A concise explanation of polar coordinates.',
            language: 'pt',
            confidence: 0.84,
          },
        },
      },
      isLoading: false,
      isError: false,
      refetch: refetchMock,
    });

    renderWithProviders(<SubmitStatus />, { route: '/submit/status/submission-1' });

    expect(screen.getByText('Current stage')).toBeInTheDocument();
    expect(screen.getByText('Generating transcript summary')).toBeInTheDocument();
    expect(screen.getByText(/Request ID: request-123/)).toBeInTheDocument();
    expect(screen.getByText('Video summary and tags')).toBeInTheDocument();
    expect(screen.getByText('A concise explanation of polar coordinates.')).toBeInTheDocument();
  });

  it('keeps success clear when transcription failed but assignment completed', () => {
    useVideoSubmissionMock.mockReturnValue({
      data: {
        ...baseSubmission,
        status: 'success',
        metadata: {
          detectedLanguage: 'en',
          transcription: {
            status: 'failed',
            error: 'Transcript fetch timed out',
          },
          assignment: {
            assignedPlaylistId: 'playlist-education',
            topCandidates: [
              {
                playlistId: 'playlist-education',
                name: 'Educacao',
                score: 12,
              },
            ],
          },
        },
      },
      isLoading: false,
      isError: false,
      refetch: refetchMock,
    });

    renderWithProviders(<SubmitStatus />, { route: '/submit/status/submission-1' });

    expect(screen.getByText('Video ready')).toBeInTheDocument();
    expect(screen.getByText('Video ready without a full transcript')).toBeInTheDocument();
    expect(screen.getByText(/Processing finished, but the full transcript was not available/)).toBeInTheDocument();
    expect(screen.getByText('Transcript fetch timed out')).toBeInTheDocument();
    expect(screen.getAllByText('Educacao')).toHaveLength(2);
  });

  it('shows duplicate status with link to the existing video', () => {
    useVideoSubmissionMock.mockReturnValue({
      data: {
        ...baseSubmission,
        video_id: null,
        duplicate_video_id: 'existing-video-1',
        status: 'duplicate',
      },
      isLoading: false,
      isError: false,
      refetch: refetchMock,
    });

    renderWithProviders(<SubmitStatus />, { route: '/submit/status/submission-1' });

    expect(screen.getByText('Duplicate detected')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View video' })).toHaveAttribute('href', '/videos/existing-video');
  });

  it('allows retry for recoverable errors', async () => {
    useVideoSubmissionMock.mockReturnValue({
      data: {
        ...baseSubmission,
        status: 'recoverable_error',
        error_message: 'OpenAI timeout',
        recoverable: true,
      },
      isLoading: false,
      isError: false,
      refetch: refetchMock,
    });

    renderWithProviders(<SubmitStatus />, { route: '/submit/status/submission-1' });

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(startProcessingMock).toHaveBeenCalledWith({
      submissionId: 'submission-1',
      videoId: 'video-1',
      youtubeUrl: 'https://www.youtube.com/watch?v=abc123DEF45',
    });
  });
});
