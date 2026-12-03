import { describe, expect, it } from 'vitest';
import { getVideoLookupColumn, listVideos, listFeaturedVideos, videoListProjection } from './video.api';
import { http, HttpResponse } from 'msw';
import { server } from '@/shared/test/mswServer';

describe('video API route lookup', () => {
  it('uses the UUID column for legacy id URLs', () => {
    expect(getVideoLookupColumn('550e8400-e29b-41d4-a716-446655440000')).toBe('id');
  });

  it('uses the YouTube column for legacy YouTube id URLs', () => {
    expect(getVideoLookupColumn('abc123DEF45')).toBe('youtube_id');
  });

  it('uses the slug column for canonical title slugs', () => {
    expect(getVideoLookupColumn('educacao-ia-aula-1')).toBe('slug');
  });
});


describe('video card projection',()=>{
  it('retains card metadata but avoids long enrichment and transcript columns',()=>{
    const columns=videoListProjection({projection:'card'}).split(',');
    expect(columns).toEqual(expect.arrayContaining(['id','slug','youtube_id','category_id','category_slug','enrichment_short_summary','enrichment_semantic_tags','enrichment_optimized_title']));
    expect(columns).not.toContain('transcript_summary');
    expect(columns).not.toContain('enrichment_summary_description');
    expect(videoListProjection()).toBe('*');
  });
  it('avoids enrichment transfer when enrichment is disabled',()=>{
    expect(videoListProjection({includeEnrichment:false})).not.toContain('enrichment_');
    expect(videoListProjection({includeEnrichment:false})).not.toContain('transcript_');
  });
});

describe('server-side duration filters', () => {
  it.each([
    ['5', ['gt.0', 'lte.300']],
    ['15', ['gt.0', 'lte.900']],
    ['30', ['gt.0', 'lte.1800']],
    ['60', ['gt.0', 'lte.3600']],
    ['long', ['gt.3600']],
    [undefined, []],
  ] as const)('sends the %s duration constraints with the paginated request', async (duration, expected) => {
    let params: URLSearchParams | undefined;
    server.use(http.get(/\/rest\/v1\/v_video_exhibition$/, ({ request }) => {
      params = new URL(request.url).searchParams;
      return HttpResponse.json([]);
    }));
    await expect(listVideos({ duration, limit: 24, offset: 24, channelName: 'Canal' })).resolves.toEqual([]);
    expect(params?.getAll('duration_seconds')).toEqual(expected);
    expect(params?.get('offset')).toBe('24');
    expect(params?.get('limit')).toBe('24');
    expect(params?.get('channel_name')).toBe('eq.Canal');
  });
});


describe('lightweight public catalog', () => {
  it('uses the light view for base-only requests', async () => {
    let called = false;
    server.use(http.get(/\/rest\/v1\/v_video_catalog_light$/, ({ request }) => {
      called = true;
      expect(new URL(request.url).searchParams.get('select')).not.toContain('enrichment_');
      return HttpResponse.json([]);
    }));
    await expect(listVideos({ includeEnrichment: false, limit: 24 })).resolves.toEqual([]);
    expect(called).toBe(true);
  });
  it.each([{ searchQuery: 'história' }, { semanticTags: ['história'] }])('preserves enrichment-dependent search %o', async (filter) => {
    let called = false;
    server.use(http.get(/\/rest\/v1\/v_video_exhibition$/, () => {
      called = true;
      return HttpResponse.json([]);
    }));
    await expect(listVideos({ includeEnrichment: false, ...filter })).resolves.toEqual([]);
    expect(called).toBe(true);
  });
});

describe('featured video cards', () => {
  it('fetches ranked enriched cards in one request with stable pagination', async () => {
    let calls = 0;
    let params: URLSearchParams | undefined;
    server.use(http.get(/\/rest\/v1\/v_video_exhibition$/, ({ request }) => {
      calls++;
      params = new URL(request.url).searchParams;
      return HttpResponse.json([]);
    }));
    await expect(listFeaturedVideos(24, 24)).resolves.toEqual([]);
    expect(calls).toBe(1);
    expect(params?.get('order')).toBe('view_count.desc,created_at.desc,id.asc');
    expect(params?.get('limit')).toBe('24');
    expect(params?.get('offset')).toBe('24');
    expect(params?.get('select')).toContain('enrichment_short_summary');
    expect(params?.get('select')).not.toContain('transcript_');
  });
});
