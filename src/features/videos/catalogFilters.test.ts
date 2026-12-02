import { describe, expect, it } from 'vitest';
import { catalogChannelRoute, catalogTopicRoute, clearCatalogFilters, readCatalogFilters, uniqueCatalogItems, writeCatalogFilter } from './catalogFilters';

describe('catalog navigation', () => {
  it('normalizes invalid options, duplicates and legacy links', () => {
    expect(readCatalogFilters(new URLSearchParams('sort=invalid&match=bad&language=und,other,pt&tag=react,web'))).toMatchObject({
      sortBy: 'recent', filterMode: 'all', languages: ['other', 'pt'], semanticTags: ['react', 'web'],
    });
  });
  it('preserves commas inside topics and unrelated URL parameters', () => {
    const next = writeCatalogFilter(new URLSearchParams('tag=old&featured=true&source=home'), 'topic', ['math, physics', 'react']);
    expect(readCatalogFilters(next).semanticTags).toEqual(['math, physics', 'react']);
    expect(next.has('tag')).toBe(false);
    expect(clearCatalogFilters(next).toString()).toBe('featured=true&source=home');
  });
  it('creates a shareable topic link without splitting punctuation', () => {
    const url = new URL(catalogTopicRoute('C++, cálculo & física'), 'https://example.com');
    expect(url.pathname).toBe('/videos');
    expect(readCatalogFilters(url.searchParams).semanticTags).toEqual(['C++, cálculo & física']);
  });
  it('preserves creator names including punctuation and clears the creator filter', () => {
    const url = new URL(catalogChannelRoute('Música & Companhia, PT'), 'https://example.com');
    expect(readCatalogFilters(url.searchParams).channelName).toBe('Música & Companhia, PT');
    expect(clearCatalogFilters(url.searchParams).has('channel')).toBe(false);
  });
  it('shares duration filters, rejects unknown values and exits the featured-only view', () => {
    const next = writeCatalogFilter(new URLSearchParams('query=cafe&featured=true&source=home'), 'duration', '15');
    expect(readCatalogFilters(next)).toMatchObject({ duration: '15', searchQuery: 'cafe', featured: false });
    expect(next.has('featured')).toBe(false);
    expect(readCatalogFilters(new URLSearchParams('duration=invalid')).duration).toBeUndefined();
    expect(readCatalogFilters(new URLSearchParams('duration=30&featured=true')).featured).toBe(false);
    expect(clearCatalogFilters(next).toString()).toBe('source=home');
    expect(writeCatalogFilter(next, 'duration', '').has('duration')).toBe(false);
  });
  it('deduplicates overlapping pages without changing first-seen ordering', () => {
    expect(uniqueCatalogItems([[{id:'a'}, {id:'b'}], [{id:'b'}, {id:'c'}]]).map((item) => item.id)).toEqual(['a','b','c']);
  });
});
