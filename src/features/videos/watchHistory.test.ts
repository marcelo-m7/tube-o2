import { beforeEach, describe, expect, it } from 'vitest';
import { clearWatchHistory, isWatchHistoryEnabled, readWatchHistory, readWatchStart, removeWatchEntry, saveWatchPosition, setWatchHistoryEnabled, watchHistoryScope, watchResumeRoute } from './watchHistory';

const guest = watchHistoryScope();
const account = watchHistoryScope('alice');
const video = { id: '550e8400-e29b-41d4-a716-446655440000', youtubeId: 'abc123DEF45', title: 'A real video' };

beforeEach(() => localStorage.clear());

describe('optional local watch history', () => {
  it('does not track playback before explicit opt-in and separates account and guest', () => {
    saveWatchPosition(guest, video, 45, 120);
    expect(readWatchHistory(guest)).toEqual([]);
    setWatchHistoryEnabled(account, true);
    saveWatchPosition(account, video, 45, 120);
    expect(readWatchHistory(account)).toHaveLength(1);
    expect(readWatchHistory(guest)).toEqual([]);
    expect(readWatchHistory(watchHistoryScope('bob'))).toEqual([]);
  });
  it('resumes only a meaningful, valid position and clears completed playback', () => {
    setWatchHistoryEnabled(guest, true);
    saveWatchPosition(guest, video, 5, 120);
    expect(readWatchHistory(guest)).toEqual([]);
    saveWatchPosition(guest, video, 45.9, 120);
    const entry = readWatchHistory(guest)[0];
    expect(entry.position).toBe(45);
    expect(watchResumeRoute(entry)).toBe('/videos/' + video.id + '?t=45');
    saveWatchPosition(guest, video, 119, 120);
    expect(readWatchHistory(guest)).toEqual([]);
  });
  it('allows removal, clearing and revoking consent', () => {
    setWatchHistoryEnabled(account, true);
    saveWatchPosition(account, video, 45, 120);
    removeWatchEntry(account, video.id);
    expect(readWatchHistory(account)).toEqual([]);
    saveWatchPosition(account, video, 50, 120);
    clearWatchHistory(account);
    expect(isWatchHistoryEnabled(account)).toBe(true);
    setWatchHistoryEnabled(account, false);
    saveWatchPosition(account, video, 60, 120);
    expect(readWatchHistory(account)).toEqual([]);
    expect(isWatchHistoryEnabled(account)).toBe(false);
  });
  it('bounds local history and rejects malformed timestamps', () => {
    setWatchHistoryEnabled(guest, true);
    for (let i=0;i<25;i++) saveWatchPosition(guest, { ...video, id: '550e8400-e29b-41d4-a716-' + String(i).padStart(12,'0') }, 20+i, 120);
    expect(readWatchHistory(guest)).toHaveLength(20);
    expect(readWatchStart('?t=45')).toBe(45);
    for (const value of ['-1','NaN','1.5','99999999999','javascript:alert(1)']) expect(readWatchStart('?t=' + value)).toBe(0);
  });
});
