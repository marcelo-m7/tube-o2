import { describe, expect, it } from 'vitest';
import { popularFallback } from './popularFallback';

const video = (id: string, view_count: number, youtube_id = id + '-yt', title = id) => ({id, view_count, youtube_id, title});
describe('cumulative popularity fallback', () => {
  it('uses positive recorded counts only and excludes placeholders and duplicate videos', () => {
    expect(popularFallback([video('zero',0), video('low',1), video('top',9), video('duplicate',2,'top-yt'),video('placeholder',20,'raw','raw')]).map(v=>v.id)).toEqual(['top','low']);
  });
  it('keeps ties deterministic and limits output', () => {
    expect(popularFallback([video('b',2),video('a',2)],1).map(v=>v.id)).toEqual(['a']);
    expect(popularFallback([video('a',0)])).toEqual([]);
  });
});
