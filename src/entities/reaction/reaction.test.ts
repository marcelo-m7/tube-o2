import { describe, expect, it } from 'vitest';
import { buildReactionHighlights, reactionCounts, reactionKeys } from './reaction.types';

describe('video reactions', () => {
  it('normalizes missing and unsupported counts', () => {
    expect(reactionCounts([{reaction:'funny',total:3},{reaction:'invalid',total:100}])).toEqual({funny:3,iconic:0,surprising:0});
  });
  it('ranks only genuine positive reactions on visible videos, excluding placeholders', () => {
    const videos = [{id:'a',title:'A gem',youtube_id:'abc'}, {id:'b',title:'Another gem',youtube_id:'def'}, {id:'c',title:'ghi',youtube_id:'ghi'}, {id:'d',title:'No votes',youtube_id:'jkl'}];
    expect(buildReactionHighlights([{video_id:'a',total:2},{video_id:'b',total:5},{video_id:'c',total:10},{video_id:'d',total:0},{video_id:'missing',total:99}],videos).map(x=>[x.video.id,x.total])).toEqual([['b',5],['a',2]]);
    expect(buildReactionHighlights([],videos)).toEqual([]);
  });
  it('isolates private votes by viewer and keeps aggregate counts public', () => {
    expect(reactionKeys.own('v','a')).not.toEqual(reactionKeys.own('v','b'));
    expect(reactionKeys.own('v','a')).not.toEqual(reactionKeys.totals('v'));
  });
});
