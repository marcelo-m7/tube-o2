import { describe, expect, it } from 'vitest';
import {
  buildCandidateUrl,
  fetchApiDurations,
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

describe('official YouTube metadata batches', () => {
  const validIds = Array.from({ length: 51 }, (_, i) => String(i).padStart(11, '0'));

  it('accepts explicit provider selection and rejects invalid values', () => {
    expect(parseArgs([]).provider).toBe('auto');
    expect(parseArgs(['--provider', 'api']).provider).toBe('api');
    expect(parseArgs(['--provider', 'html']).provider).toBe('html');
    expect(() => parseArgs(['--provider', 'invalid'])).toThrow();
  });

  it('deduplicates IDs, requests at most 50, and ignores invalid and unexpected results', async () => {
    const calls = [];
    const fetcher = async url => {
      const query = new URL(url).searchParams;
      const ids = query.get('id').split(',');
      calls.push(ids);
      expect(query.get('part')).toBe('contentDetails,snippet');
      return {
        ok: true,
        json: async () => ({ items: [
          ...ids.map(id => ({ id, contentDetails: { duration: 'PT1M2S' }, snippet: { liveBroadcastContent: 'none' } })),
          { id: 'foreignId00', contentDetails: { duration: 'PT30M' }, snippet: { liveBroadcastContent: 'none' } },
        ] }),
      };
    };
    const durations = await fetchApiDurations([...validIds, validIds[0], 'bad'], 'test-key', fetcher);
    expect(calls.map(x => x.length)).toEqual([50, 1]);
    expect(durations.size).toBe(51);
    expect(durations.get(validIds[0])).toBe(62);
    expect(durations.has('foreignId00')).toBe(false);
  });

  it('does not assign durations for upcoming, live, omitted, or zero-duration videos', async () => {
    const items = [
      { id: validIds[0], contentDetails: { duration: 'PT2M' }, snippet: { liveBroadcastContent: 'upcoming' } },
      { id: validIds[1], contentDetails: { duration: 'PT1M' }, snippet: { liveBroadcastContent: 'live' } },
      { id: validIds[2], contentDetails: { duration: 'P0D' }, snippet: { liveBroadcastContent: 'none' } },
      { id: validIds[3], contentDetails: {}, snippet: { liveBroadcastContent: 'none' } },
      { id: validIds[4], contentDetails: { duration: 'PT12S' }, snippet: { liveBroadcastContent: 'none' } },
    ];
    const result = await fetchApiDurations(validIds.slice(0, 6), 'test-key', async () => ({ ok: true, json: async () => ({ items }) }));
    expect([...result]).toEqual([[validIds[4], 12]]);
  });

  it('fails closed on quota errors and does not expose a credential in network errors', async () => {
    await expect(fetchApiDurations(validIds, 'test-key', async () => ({ ok: false, status: 403 }))).rejects.toThrow('HTTP 403');
    await expect(fetchApiDurations(validIds, '', async () => { throw new Error('unexpected request'); })).rejects.toThrow('Missing YOUTUBE_API_KEY');
    await expect(fetchApiDurations(validIds, 'test-key', async url => { throw new Error(url); })).rejects.toThrow(/^YouTube Data API request failed\.$/);
  });
});


describe('channel-scoped backfill', () => {
  const rest = 'https://example.com/rest/v1';
  const video = { id: '550e8400-e29b-41d4-a716-446655440000', youtube_id: 'abc123DEF45' };
  const categoryId = 'b9dbc86d-d729-4f4f-871c-13f2e64c8681';

  it('scopes the selection and conditional write to the same exact channel', () => {
    const args = parseArgs(['--channel', 'MasterChef Brasil', '--category-id', categoryId, '--limit', '400', '--provider', 'api']);
    expect(args.channel).toBe('MasterChef Brasil');
    expect(args.write).toBe(false);
    const candidates = new URL(buildCandidateUrl(rest, args)).searchParams;
    const update = new URL(buildUpdateUrl(rest, video, args.categoryId, args.channel)).searchParams;
    for (const params of [candidates, update]) {
      expect(params.get('channel_name')).toBe('in.("MasterChef Brasil")');
      expect(params.get('category_id')).toBe('eq.' + categoryId);
      expect(params.get('or')).toBe('(duration_seconds.is.null,duration_seconds.lte.0)');
    }
    expect(update.get('youtube_id')).toBe('eq.' + video.youtube_id);
  });

  it('quotes punctuation, backslashes and quotes without introducing another filter', () => {
    const name = 'Canal "A", B (PT) \\ & C';
    const args = parseArgs(['--channel', name]);
    const params = new URL(buildCandidateUrl(rest, args)).searchParams;
    expect(params.get('channel_name')).toBe('in.("Canal \\"A\\", B (PT) \\\\ & C")');
    expect([...params.keys()]).toEqual(['select', 'or', 'youtube_id', 'order', 'limit', 'channel_name']);
  });

  it('rejects missing, blank, control-character, overlong and flag-like channel values', () => {
    for (const args of [['--channel'], ['--channel', '   '], ['--channel', '\nMasterChef'], ['--channel', 'a'.repeat(201)], ['--channel', '--write']]) {
      expect(() => parseArgs(args)).toThrow('Invalid --channel');
    }
    expect(new URL(buildCandidateUrl(rest, parseArgs([]))).searchParams.has('channel_name')).toBe(false);
    expect(new URL(buildUpdateUrl(rest, video)).searchParams.has('channel_name')).toBe(false);
  });
});
