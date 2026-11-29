import { isTerminalSubmissionStatus } from '@/features/video-submissions/submissionStatus';

type SubmissionState = { status: string | null };

export function submissionRefetchInterval(status: string | null | undefined): number | false {
  if (isTerminalSubmissionStatus(status)) return false;
  return status === 'processing' ? 1000 : 5000;
}

export function batchSubmissionRefetchInterval(
  submissions: SubmissionState[] | undefined,
  expectedCount: number,
): number | false {
  if (expectedCount === 0) return false;
  if (submissions?.some(({ status }) => status === 'processing')) return 1000;
  // A partial response cannot prove that every requested submission finished.
  if (submissions?.length === expectedCount && submissions.every(({ status }) => isTerminalSubmissionStatus(status))) {
    return false;
  }
  return 5000;
}

export function recentSubmissionRefetchInterval(submissions: SubmissionState[] | undefined): number {
  if (submissions?.some(({ status }) => status === 'processing')) return 1500;
  if (submissions?.some(({ status }) => !isTerminalSubmissionStatus(status))) return 5000;
  // Idle lists still refresh so changes from another tab/device remain visible.
  return 30000;
}
