import { describe, expect, it } from 'vitest';
import {
  buildCandidateUrl,
  buildUpdateUrl,
  parseArgs,
  extractDurationSecondsFromYoutubeHtml,
  parseIso8601DurationToSeconds,
} from './backfill-video-durations.mjs';

describe('backfill-video-durations parser', () => {
  it('parses ISO 8601 durations', () => {
    expect(parseIso8601DurationToSeconds('PT45S')).toBe(45);
    expect(parseIso8601DurationToSeconds('PT2M05S')).toBe(125);
    expect(parseIso8601DurationToSeconds('PT1H02M03S')).toBe(3723);
  });

  it('extracts lengthSeconds from public YouTube HTML', () => {
    expect(extractDurationSecondsFromYoutubeHtml('{"videoDetails":{"lengthSeconds":"251"}}')).toBe(251);
  });

  it('falls back to public duration metadata', () => {
    expect(extractDurationSecondsFromYoutubeHtml('<meta itemprop="duration" content="PT3M12S">')).toBe(192);
  });

  it('returns null when no duration is present', () => {
    expect(extractDurationSecondsFromYoutubeHtml('<html><title>Video</title></html>')).toBeNull();
  });
});

describe('duration backfill safeguards', () => {
  const id = '550e8400-e29b-41d4-a716-446655440000';
  const rest = 'https://example.com/rest/v1';

  it('defaults to dry-run and never writes when both flags are present', () => {
    expect(parseArgs([]).write).toBe(false);
    expect(parseArgs(['--write']).write).toBe(true);
    expect(parseArgs(['--write', '--dry-run']).write).toBe(false);
    expect(parseArgs(['--dry-run', '--write']).write).toBe(false);
  });

  it('rejects invalid arguments before performing requests', () => {
    for (const args of [['--limit'], ['--limit', 'NaN'], ['--limit', '0'], ['--limit', '1001'], ['--concurrency', '6'], ['--after', 'bad'], ['--category-id'], ['--category-id', 'bad'], ['--writ']]) {
      expect(() => parseArgs(args)).toThrow();
    }
  });

  it('uses a stable UUID cursor instead of an offset into a changing queue', () => {
    const params = new URL(buildCandidateUrl(rest, parseArgs(['--after', id, '--limit', '25']))).searchParams;
    expect(params.get('id')).toBe('gt.' + id);
    expect(params.get('order')).toBe('id.asc');
    expect(params.get('limit')).toBe('25');
    expect(params.get('or')).toBe('(duration_seconds.is.null,duration_seconds.lte.0)');
  });

  it('scopes both reads and conditional writes to the selected category', () => {
    const categoryId = 'b9dbc86d-d729-4f4f-871c-13f2e64c8681';
    const args = parseArgs(['--category-id', categoryId, '--after', id]);
    expect(args.categoryId).toBe(categoryId);
    expect(args.write).toBe(false);
    const candidates = new URL(buildCandidateUrl(rest, args)).searchParams;
    expect(candidates.get('category_id')).toBe('eq.' + categoryId);
    expect(candidates.get('id')).toBe('gt.' + id);
    expect(new URL(buildUpdateUrl(rest, { id, youtube_id: 'abc123DEF45' }, args.categoryId)).searchParams.get('category_id')).toBe('eq.' + categoryId);
    expect(new URL(buildCandidateUrl(rest, parseArgs([]))).searchParams.has('category_id')).toBe(false);
    expect(new URL(buildUpdateUrl(rest, { id, youtube_id: 'abc123DEF45' })).searchParams.has('category_id')).toBe(false);
  });

  it('guards writes against concurrent duration and YouTube ID changes', () => {
    const params = new URL(buildUpdateUrl(rest, { id, youtube_id: 'abc123DEF45' })).searchParams;
    expect(params.get('id')).toBe('eq.' + id);
    expect(params.get('youtube_id')).toBe('eq.abc123DEF45');
    expect(params.get('or')).toBe('(duration_seconds.is.null,duration_seconds.lte.0)');
    expect(params.get('select')).toBe('id');
  });

  it('rejects durations beyond the integer storage range', () => {
    expect(parseIso8601DurationToSeconds('P999999999D')).toBeNull();
    expect(extractDurationSecondsFromYoutubeHtml('{"lengthSeconds":"999999999999"}')).toBeNull();
  });
});
