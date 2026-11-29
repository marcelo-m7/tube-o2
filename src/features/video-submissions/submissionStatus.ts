import { getVideoSubmissionMetadata, type VideoSubmission, type VideoSubmissionStatus } from '@/entities/video_submission/video_submission.types';

const terminalStatuses = new Set<string>([
  'success',
  'failed',
  'duplicate',
  'recoverable_error',
] satisfies VideoSubmissionStatus[]);

export function isTerminalSubmissionStatus(status: string | null | undefined): boolean {
  return typeof status === 'string' && terminalStatuses.has(status);
}

export function isPlaylistImportSubmission(submission: VideoSubmission): boolean {
  return getVideoSubmissionMetadata(submission.metadata).source === 'youtube_playlist_import';
}
