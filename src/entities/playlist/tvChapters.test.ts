import { describe, expect, it } from 'vitest';
import { readTvChapters } from './tvChapters';

const id = '7rDZg6_7sWY';
const metadata = (chapters: unknown) => ({ chapters_by_video: { [id]: chapters } });

describe('readTvChapters', () => {
  it('sorts valid chapters, including the zero timestamp, and trims titles', () => {
    expect(readTvChapters(metadata([
      { start_seconds: 140, title: ' Segundo ' },
      { start_seconds: 0, title: 'Primeiro' },
    ]), id)).toEqual([
      { startSeconds: 0, title: 'Primeiro' },
      { startSeconds: 140, title: 'Segundo' },
    ]);
  });

  it('rejects invalid entries, duplicate timestamps and times outside known duration', () => {
    expect(readTvChapters(metadata([
      null,
      { start_seconds: -1, title: 'negative' },
      { start_seconds: 1.5, title: 'fraction' },
      { start_seconds: '2', title: 'string' },
      { start_seconds: 3, title: ' ' },
      { start_seconds: 4, title: 'valid' },
      { start_seconds: 4, title: 'duplicate' },
      { start_seconds: 100, title: 'end' },
      { start_seconds: 10000000, title: 'overflow' },
    ]), id, 100)).toEqual([{ startSeconds: 4, title: 'valid' }]);
  });

  it('accepts timestamps when duration is unknown and ignores unrelated or malformed metadata', () => {
    expect(readTvChapters(metadata([{ start_seconds: 3259, title: 'Final' }]), id, null)).toHaveLength(1);
    expect(readTvChapters(metadata([]), 'invalid')).toEqual([]);
    expect(readTvChapters(metadata([{ start_seconds: 0, title: 'Other' }]), 'abcdefghijk')).toEqual([]);
    expect(readTvChapters({ chapters_by_video: { [id]: {} } }, id)).toEqual([]);
    expect(readTvChapters(null, id)).toEqual([]);
  });
});
