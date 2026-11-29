import { describe, expect, it } from 'vitest';
import { clearCatalogFilters, readCatalogFilters, uniqueCatalogItems, writeCatalogFilter } from './catalogFilters';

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
  it('deduplicates overlapping pages without changing first-seen ordering', () => {
    expect(uniqueCatalogItems([[{id:'a'}, {id:'b'}], [{id:'b'}, {id:'c'}]]).map((item) => item.id)).toEqual(['a','b','c']);
  });
});
