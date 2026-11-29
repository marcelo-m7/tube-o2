import { describe, expect, it } from 'vitest';
import { getVideoLookupColumn, videoListProjection } from './video.api';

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
