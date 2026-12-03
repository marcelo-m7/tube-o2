import { useLocation, useNavigate } from 'react-router-dom';
import type { MouseEvent } from 'react';

const CATALOG_PATHS = new Set(['/', '/videos', '/playlists', '/tv-tube', '/favorites']);
const PLAYLIST_PATH = /^\/playlists\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type Origin = { path: string; index?: number };

function allowedPath(path: unknown): URL | undefined {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return;
  if (Array.from(path).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return;
  try {
    const url = new URL(path, 'https://open2.tech');
    if (url.origin !== 'https://open2.tech' || (!CATALOG_PATHS.has(url.pathname) && !PLAYLIST_PATH.test(url.pathname))) return;
    return url;
  } catch { return; }
}

export function catalogOriginState(location: { pathname: string; search: string; hash: string }, index?: number) {
  const path = location.pathname + location.search + location.hash;
  if (!allowedPath(path)) return undefined;
  return { catalogOrigin: { path, index: typeof index === 'number' && Number.isSafeInteger(index) && index >= 0 ? index : undefined } };
}

export function readCatalogOrigin(state: unknown): Origin | undefined {
  if (!state || typeof state !== 'object' || !('catalogOrigin' in state)) return;
  const origin = state.catalogOrigin;
  if (!origin || typeof origin !== 'object' || !('path' in origin) || !allowedPath(origin.path)) return;
  const index = 'index' in origin && typeof origin.index === 'number' && Number.isSafeInteger(origin.index) && origin.index >= 0 ? origin.index : undefined;
  return { path: String(origin.path), index };
}

export function catalogReturnLabel(path: string, fallback: string) {
  const url = allowedPath(path);
  if (!url) return fallback;
  if (url.pathname === '/') return 'common.backToHome';
  if (url.pathname === '/videos') return 'videoDetails.backToCatalog';
  if (url.pathname === '/playlists') return 'playlistDetails.backToPlaylists';
  if (url.pathname === '/favorites') return 'header.favorites';
  if (url.pathname === '/tv-tube') return url.searchParams.get('view') === 'films' ? 'tvTube.backToFilms' : 'tvTube.backToTv';
  return 'playlistDetails.sequenceBack';
}

function historyIndex(): number | undefined {
  const index: unknown = typeof window === 'undefined' ? undefined : window.history.state?.idx;
  return typeof index === 'number' && Number.isSafeInteger(index) && index >= 0 ? index : undefined;
}

export function useCatalogOrigin() {
  const location = useLocation();
  return catalogOriginState(location, historyIndex());
}

/** Keep an ordinary safe href for copied/new-tab links. POP only when the originating entry is immediately behind us. */
export function useCatalogReturn(fallback: string, fallbackLabel: string) {
  const location = useLocation();
  const navigate = useNavigate();
  const origin = readCatalogOrigin(location.state);
  const to = origin?.path ?? fallback;
  const labelKey = origin ? catalogReturnLabel(to, fallbackLabel) : fallbackLabel;
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const index = historyIndex();
    if (origin?.index !== undefined && index === origin.index + 1) {
      event.preventDefault();
      navigate(-1);
    }
  }
  return { to, labelKey, onClick };
}
