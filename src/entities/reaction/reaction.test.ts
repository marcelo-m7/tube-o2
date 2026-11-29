import { describe, expect, it } from 'vitest';
import { reactionCounts, reactionKeys } from './reaction.types';

describe('video reactions', () => {
  it('normalizes missing and unsupported counts', () => {
    expect(reactionCounts([{reaction:'funny',total:3},{reaction:'invalid',total:100}])).toEqual({funny:3,iconic:0,surprising:0});
  });
  it('isolates private votes by viewer and keeps aggregate counts public', () => {
    expect(reactionKeys.own('v','a')).not.toEqual(reactionKeys.own('v','b'));
    expect(reactionKeys.own('v','a')).not.toEqual(reactionKeys.totals('v'));
  });
});
