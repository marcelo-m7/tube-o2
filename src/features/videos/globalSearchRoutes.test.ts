import { describe, expect, it } from 'vitest';
import { catalogSearchRoute, type SearchScope } from './globalSearchRoutes';

describe('global discovery routes', () => {
  it.each([
    ['videos', '/videos', 'query'],
    ['channels', '/videos', 'channel'],
    ['collections', '/playlists', 'query'],
    ['shows', '/tv-tube', 'q'],
    ['films', '/tv-tube', 'q'],
  ] as const)('preserves the existing %s catalog URL contract', (scope: SearchScope, path, key) => {
    const url = new URL(catalogSearchRoute(scope, ' Café & cinema '), 'https://open2.tech');
    expect(url.pathname).toBe(path);
    expect(url.searchParams.get(key)).toBe('Café & cinema');
    expect(url.searchParams.get('view')).toBe(scope === 'films' ? 'films' : null);
  });

  it('handles empty queries without empty filter parameters', () => {
    expect(catalogSearchRoute('videos', '   ')).toBe('/videos');
    expect(catalogSearchRoute('films', '')).toBe('/tv-tube?view=films');
  });
});
