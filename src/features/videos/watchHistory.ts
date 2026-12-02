const PREFIX = 'tube-o2.watch.history.v1:';
const LIMIT = 20;
const TTL = 30 * 24 * 60 * 60 * 1000;
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const YOUTUBE_ID = /^[a-zA-Z0-9_-]{11}$/;

type WatchIdentity = { id: string; youtubeId: string; title: string };
export type WatchEntry = WatchIdentity & { position: number; duration: number; updatedAt: number };
type WatchState = { enabled: boolean; entries: WatchEntry[] };

export const watchHistoryScope = (userId?: string) => userId ? 'account:' + userId : 'guest';
const empty = (): WatchState => ({ enabled: false, entries: [] });

function validEntry(value: unknown): value is WatchEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as WatchEntry;
  return typeof entry.id === 'string' && UUID.test(entry.id) && typeof entry.youtubeId === 'string' && YOUTUBE_ID.test(entry.youtubeId)
    && typeof entry.title === 'string' && entry.title.trim().length > 0
    && Number.isFinite(entry.position) && Number.isFinite(entry.duration) && entry.position >= 10 && entry.position < entry.duration
    && Number.isFinite(entry.updatedAt) && entry.updatedAt > Date.now() - TTL && entry.updatedAt <= Date.now();
}

function read(scope: string): WatchState {
  try {
    const value = JSON.parse(localStorage.getItem(PREFIX + scope) ?? '{}') as Partial<WatchState>;
    if (value?.enabled !== true) return empty();
    const entries = Array.isArray(value.entries) ? value.entries.filter(validEntry) : [];
    return { enabled: true, entries: [...new Map(entries.map(entry => [entry.id, entry])).values()].sort((a,b) => b.updatedAt - a.updatedAt).slice(0, LIMIT) };
  } catch { return empty(); }
}

function write(scope: string, state: WatchState) {
  try { localStorage.setItem(PREFIX + scope, JSON.stringify(state)); } catch { /* Optional local history. */ }
}

export function isWatchHistoryEnabled(scope: string) { return read(scope).enabled; }
export function setWatchHistoryEnabled(scope: string, enabled: boolean) {
  write(scope, enabled ? { ...read(scope), enabled: true } : empty());
}
export function readWatchHistory(scope: string) { return read(scope).entries; }
export function clearWatchHistory(scope: string) { write(scope, { ...read(scope), entries: [] }); }
export function removeWatchEntry(scope: string, id: string) {
  const state = read(scope);
  write(scope, { ...state, entries: state.entries.filter(entry => entry.id !== id) });
}

export function saveWatchPosition(scope: string, video: WatchIdentity, position: number, duration: number, ended = false) {
  const state = read(scope);
  if (!state.enabled || !UUID.test(video.id) || !YOUTUBE_ID.test(video.youtubeId) || !video.title.trim()
    || !Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0 || position < 0 || position > duration + 2) return;
  const remaining = state.entries.filter(entry => entry.id !== video.id);
  if (ended || position >= duration - Math.min(20, duration * 0.05)) {
    if (remaining.length !== state.entries.length) write(scope, { ...state, entries: remaining });
    return;
  }
  if (position < 10) return;
  const seconds = Math.floor(position);
  const old = state.entries.find(entry => entry.id === video.id);
  if (old?.position === seconds && old.duration === Math.floor(duration) && old.youtubeId === video.youtubeId) return;
  const entry = { ...video, title: video.title.trim().slice(0, 200), position: seconds, duration: Math.floor(duration), updatedAt: Date.now() };
  if (validEntry(entry)) write(scope, { ...state, entries: [entry, ...remaining].slice(0, LIMIT) });
}

export function readWatchStart(search: string): number {
  const raw = new URLSearchParams(search).get('t');
  if (!raw || !/^\d{1,7}$/.test(raw)) return 0;
  return Number(raw);
}
export function watchResumeRoute(entry: WatchEntry) {
  return '/videos/' + encodeURIComponent(entry.id) + '?t=' + entry.position;
}
