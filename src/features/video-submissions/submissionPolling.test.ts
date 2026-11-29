import { describe, expect, it } from 'vitest';
import { submissionRefetchInterval, batchSubmissionRefetchInterval, recentSubmissionRefetchInterval } from './submissionPolling';

describe('adaptive submission polling', () => {
  it('keeps processing responsive and stops completed detail polling', () => {
    expect(submissionRefetchInterval('processing')).toBe(1000);
    expect(submissionRefetchInterval('pending')).toBe(5000);
    expect(submissionRefetchInterval('recoverable_error')).toBe(false);
    expect(submissionRefetchInterval('success')).toBe(false);
  });

  it('keeps polling incomplete batches even if returned rows are terminal', () => {
    expect(batchSubmissionRefetchInterval([{ status: 'success' }], 2)).toBe(5000);
    expect(batchSubmissionRefetchInterval([{ status: 'success' }, { status: 'duplicate' }], 2)).toBe(false);
    expect(batchSubmissionRefetchInterval([{ status: 'processing' }], 2)).toBe(1000);
    expect(batchSubmissionRefetchInterval([], 0)).toBe(false);
  });

  it('reduces idle recent polling while preserving updates for active imports', () => {
    expect(recentSubmissionRefetchInterval(undefined)).toBe(30000);
    expect(recentSubmissionRefetchInterval([])).toBe(30000);
    expect(recentSubmissionRefetchInterval([{ status: 'failed' }, { status: 'success' }])).toBe(30000);
    expect(recentSubmissionRefetchInterval([{ status: 'pending' }])).toBe(5000);
    expect(recentSubmissionRefetchInterval([{ status: 'pending' }, { status: 'processing' }])).toBe(1500);
  });
});
