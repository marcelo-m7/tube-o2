import { describe, expect, it } from 'vitest';
import { shareUrl, whatsappShareUrl, shareImage, sharePreviewImage } from './socialShare';

describe('public share links', () => {
  it('keeps canonical video URL and explicit timestamp only', () => {
    expect(shareUrl('/videos/a-video?playlist=private&mode=chaos&t=9#foo', 62.9)).toBe('https://open2.tech/videos/a-video?t=62');
    expect(shareUrl('/videos/a-video?t=9')).toBe('https://open2.tech/videos/a-video');
  });
  it('preserves TV program and cinema routes without private state', () => {
    expect(shareUrl('/tv-tube?view=films&q=search', 20)).toBe('https://open2.tech/tv-tube?view=films');
    expect(shareUrl('/tv-tube?program=Teste+TV')).toBe('https://open2.tech/tv-tube?program=Teste+TV');
  });
  it('rejects external targets and invalid timestamps', () => {
    expect(() => shareUrl('//example.com')).toThrow();
    expect(shareUrl('/videos/test', Infinity)).toBe('https://open2.tech/videos/test');
    expect(shareUrl('/videos/test', -3)).toBe('https://open2.tech/videos/test');
  });
  it('encodes message and uses the safe default artwork', () => {
    expect(new URL(whatsappShareUrl('A & B', shareUrl('/'))).searchParams.get('text')).toBe('A & B\nhttps://open2.tech/');
    expect(shareImage('javascript:alert(1)')).toBe(sharePreviewImage);
    expect(shareImage()).toBe(sharePreviewImage);
  });
});
