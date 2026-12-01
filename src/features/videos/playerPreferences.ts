export const WATCH_PREFERENCES_KEY = 'tube-o2.watch.preferences.v1';

type WatchPreference = 'theater' | 'shortcuts';

export function readWatchPreference(key: WatchPreference, fallback: boolean): boolean {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(WATCH_PREFERENCES_KEY) ?? '{}');
    if (saved && typeof saved === 'object' && key in saved) {
      const value = (saved as Record<string, unknown>)[key];
      if (typeof value === 'boolean') return value;
    }
  } catch { /* Playback remains usable with storage blocked. */ }
  return fallback;
}

export function saveWatchPreference(key: WatchPreference, value: boolean): void {
  try {
    let saved: unknown;
    try { saved = JSON.parse(localStorage.getItem(WATCH_PREFERENCES_KEY) ?? '{}'); } catch { saved = {}; }
    const preferences = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    localStorage.setItem(WATCH_PREFERENCES_KEY, JSON.stringify({ ...preferences, [key]: value }));
  } catch { /* Preference persistence is optional. */ }
}
