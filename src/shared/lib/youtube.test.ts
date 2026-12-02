import { describe, expect, it } from 'vitest';
import { extractYouTubeId, getReliableYouTubeThumbnailUrl, getYouTubeThumbnailSrcSet, getYouTubeEmbedUrl, getYouTubeThumbnail, getYouTubeWatchUrl, extractYouTubePlaylistId } from './youtube';

describe('youtube helpers', () => {
  it('extracts YouTube IDs from supported URLs', () => {
    // Standard and common formats
    expect(extractYouTubeId('https://www.youtube.com/watch?v=abc123DEF45')).toBe('abc123DEF45');
    expect(extractYouTubeId('https://youtu.be/abc123DEF45')).toBe('abc123DEF45');
    expect(extractYouTubeId('https://www.youtube.com/embed/abc123DEF45')).toBe('abc123DEF45');
    expect(extractYouTubeId('https://www.youtube.com/v/abc123DEF45')).toBe('abc123DEF45');
    expect(extractYouTubeId('https://www.youtube.com/shorts/abc123DEF45')).toBe('abc123DEF45');
    expect(extractYouTubeId('abc123DEF45')).toBe('abc123DEF45');

    // URLs with tracking parameters (si parameter)
    expect(extractYouTubeId('https://youtu.be/QK9f08aiM9c?si=qQh7iWQ1BrzjLtSy')).toBe('QK9f08aiM9c');
    expect(extractYouTubeId('https://www.youtube.com/watch?v=abc123DEF45&si=some-tracker')).toBe('abc123DEF45');
    
    // New and edge case formats
    expect(extractYouTubeId('https://www.youtube.com/live/abc123DEF45')).toBe('abc123DEF45');
    expect(extractYouTubeId('https://www.youtube.com/watch/abc123DEF45')).toBe('abc123DEF45');
  });

  it('returns null for invalid YouTube URLs', () => {
    expect(extractYouTubeId('https://example.com/watch?v=abc123DEF45')).toBeNull();
    expect(extractYouTubeId('not-a-url')).toBeNull();
    expect(extractYouTubeId('https://www.youtube.com/invalid/abc123DEF45')).toBeNull();
    expect(extractYouTubeId('https://www.youtube.com/watch?v=short')).toBeNull(); // Too short ID
  });

  it('builds embed and thumbnail URLs', () => {
    const videoId = 'abc123DEF45';
    expect(getYouTubeEmbedUrl(videoId)).toBe('https://www.youtube.com/embed/abc123DEF45');
    expect(getYouTubeThumbnail(videoId)).toBe(
      'https://img.youtube.com/vi/abc123DEF45/hqdefault.jpg',
    );
    expect(getYouTubeThumbnail(videoId, 'high')).toBe(
      'https://img.youtube.com/vi/abc123DEF45/hqdefault.jpg',
    );
    expect(getYouTubeThumbnail(videoId, 'max')).toBe(
      'https://img.youtube.com/vi/abc123DEF45/maxresdefault.jpg',
    );
    expect(getYouTubeWatchUrl(videoId)).toBe('https://www.youtube.com/watch?v=abc123DEF45');
  });

  it('normalizes max-resolution thumbnails to reliable YouTube thumbnails', () => {
    expect(getReliableYouTubeThumbnailUrl('https://img.youtube.com/vi/abc123DEF45/maxresdefault.jpg')).toBe(
      'https://img.youtube.com/vi/abc123DEF45/hqdefault.jpg',
    );
    expect(getReliableYouTubeThumbnailUrl(null, '/placeholder.svg')).toBe('/placeholder.svg');
    expect(getReliableYouTubeThumbnailUrl('   ')).toBe('/placeholder.svg');
    expect(getReliableYouTubeThumbnailUrl(undefined)).toBe('/placeholder.svg');
    expect(getReliableYouTubeThumbnailUrl('https://i.ytimg.com/vi/abc123DEF45/maxresdefault.jpg?x=1#preview')).toBe('https://i.ytimg.com/vi/abc123DEF45/hqdefault.jpg?x=1#preview');
  });

  it('preserves public cover URLs and nonstandard YouTube paths byte-for-byte', () => {
    for (const src of [
      'https://covers.example/posters/maxresdefault.jpg?signature=ABC',
      'https://i.ytimg.com.evil.test/vi/abc123DEF45/maxresdefault.jpg',
      'https://i.ytimg.com/other/maxresdefault.jpg',
      'http://img.youtube.com/vi/abc123DEF45/maxresdefault.jpg',
      'https://user:pass@img.youtube.com/vi/abc123DEF45/maxresdefault.jpg',
    ]) {
      expect(getReliableYouTubeThumbnailUrl(src)).toBe(src);
      expect(getYouTubeThumbnailSrcSet(src)).toBeUndefined();
    }
  });

  it('only offers responsive variants for recognized standard YouTube thumbnails', () => {
    expect(getYouTubeThumbnailSrcSet('https://i.ytimg.com/vi/abc123DEF45/hqdefault.jpg')).toBe('https://i.ytimg.com/vi/abc123DEF45/mqdefault.jpg 320w, https://i.ytimg.com/vi/abc123DEF45/hqdefault.jpg 480w');
    for (const src of [null,'/placeholder.svg','https://example.com/vi/abc123DEF45/hqdefault.jpg','https://i.ytimg.com.evil.test/vi/abc123DEF45/hqdefault.jpg','https://i.ytimg.com/vi/abc123DEF45/custom.jpg']) {
      expect(getYouTubeThumbnailSrcSet(src)).toBeUndefined();
    }
  });

  it('extracts YouTube playlist IDs from supported URLs', () => {
    expect(extractYouTubePlaylistId('https://www.youtube.com/playlist?list=PLqRRLx0cl0hq0T4SV-BHhCicWOpzyWcHd')).toBe('PLqRRLx0cl0hq0T4SV-BHhCicWOpzyWcHd');
    expect(extractYouTubePlaylistId('https://www.youtube.com/watch?v=VIDEO_ID&list=PLqRRLx0cl0hq0T4SV-BHhCicWOpzyWcHd')).toBe('PLqRRLx0cl0hq0T4SV-BHhCicWOpzyWcHd');
    expect(extractYouTubePlaylistId('https://www.youtube.com/watch?v=VIDEO_ID&list=PLqRRLx0cl0hq0T4SV-BHhCicWOpzyWcHd&index=1')).toBe('PLqRRLx0cl0hq0T4SV-BHhCicWOpzyWcHd');
  });

  it('returns null for URLs without a playlist ID', () => {
    expect(extractYouTubePlaylistId('https://www.youtube.com/watch?v=VIDEO_ID')).toBeNull();
    expect(extractYouTubePlaylistId('https://www.youtube.com/')).toBeNull();
    expect(extractYouTubePlaylistId('https://example.com/playlist?list=ID')).toBeNull(); // Invalid domain
  });
});