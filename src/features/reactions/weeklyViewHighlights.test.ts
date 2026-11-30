import { describe, expect, it } from 'vitest';
import { buildReactionHighlights } from '@/entities/reaction/reaction.types';

const video = (id: string, title = id) => ({id, title, youtube_id: id + '-yt'});
describe('weekly view highlight ranking', () => {
  it('does not invent rankings from an empty aggregate', () => {
    expect(buildReactionHighlights([], [video('a')])).toEqual([]);
  });
  it('sorts real aggregate counts and excludes missing metadata', () => {
    const rows = [{video_id:'b',total:3},{video_id:'a',total:8},{video_id:'missing',total:9},{video_id:'placeholder',total:10}];
    expect(buildReactionHighlights(rows,[video('a'),video('b'),video('placeholder','placeholder-yt')]).map(x=>[x.video.id,x.total])).toEqual([['a',8],['b',3]]);
  });
  it('keeps ties deterministic and bounds the result', () => {
    expect(buildReactionHighlights([{video_id:'b',total:4},{video_id:'a',total:4}],[video('a'),video('b')],1).map(x=>x.video.id)).toEqual(['a']);
  });
});
