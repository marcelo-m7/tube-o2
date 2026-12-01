import { beforeEach, describe, expect, it } from 'vitest';
import { readWatchPreference, saveWatchPreference, WATCH_PREFERENCES_KEY } from '@/features/videos/playerPreferences';

beforeEach(() => localStorage.removeItem(WATCH_PREFERENCES_KEY));

describe('watch preferences', () => {
  it('persists independent preferences', () => {
    saveWatchPreference('theater', true);
    saveWatchPreference('shortcuts', false);
    expect(readWatchPreference('theater', false)).toBe(true);
    expect(readWatchPreference('shortcuts', true)).toBe(false);
  });

  it('falls back safely when storage is malformed', () => {
    localStorage.setItem(WATCH_PREFERENCES_KEY, 'not json');
    expect(readWatchPreference('theater', false)).toBe(false);
    expect(readWatchPreference('shortcuts', true)).toBe(true);
  });
});
