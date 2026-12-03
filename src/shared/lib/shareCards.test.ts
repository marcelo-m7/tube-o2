import { describe, expect, it } from 'vitest';
import { cardFormats, cardTimestamp, containArtwork, wrapCardText } from './shareCards';

describe('share card layout', () => {
  it('uses exact social export dimensions', () => {
    expect(cardFormats.square).toMatchObject({width:1080,height:1080});
    expect(cardFormats.story).toMatchObject({width:1080,height:1920});
    expect(cardFormats.landscape).toMatchObject({width:1200,height:630});
  });
  it('contains vertical artwork without cropping', () => {
    expect(containArtwork(600,900,400,300)).toEqual({width:200,height:300,x:100,y:0});
  });
  it('wraps long words, limits lines and indicates truncation', () => {
    const lines=wrapCardText('abcdefghijk more words',line=>line.length<=5,2);
    expect(lines).toEqual(['abcde','fghi…']);
    expect(wrapCardText(' hello   world ',line=>line.length<=20,2)).toEqual(['hello world']);
    expect(wrapCardText('hidden',()=>true,0)).toEqual([]);
  });
  it('formats timestamps including hours', () => {
    expect(cardTimestamp(62.8)).toBe('1:02');
    expect(cardTimestamp(3661)).toBe('1:01:01');
    expect(cardTimestamp(0)).toBe('');
    expect(cardTimestamp(Infinity)).toBe('');
  });
});
