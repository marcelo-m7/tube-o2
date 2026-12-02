export const searchScopes = ['videos', 'channels', 'collections', 'shows', 'films'] as const;
export type SearchScope = typeof searchScopes[number];

/** Delegate to the existing catalog URL contracts, not a second search API. */
export function catalogSearchRoute(scope: SearchScope, rawQuery: string): string {
  const query = rawQuery.trim();
  const path = scope === 'collections' ? '/playlists' : scope === 'shows' || scope === 'films' ? '/tv-tube' : '/videos';
  const params = new URLSearchParams();
  if (scope === 'films') params.set('view', 'films');
  if (query) params.set(scope === 'channels' ? 'channel' : scope === 'shows' || scope === 'films' ? 'q' : 'query', query);
  return params.size ? path + '?' + params.toString() : path;
}
