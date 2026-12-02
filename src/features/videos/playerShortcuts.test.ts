import { describe, expect, it, vi } from 'vitest';
import { acceptsPlayerShortcut, runPlaybackShortcut, type PlaybackControls } from '@/features/videos/playerShortcuts';

const makePlayer = (): PlaybackControls => ({
  getPlayerState: vi.fn(() => 1), playVideo: vi.fn(), pauseVideo: vi.fn(),
  getCurrentTime: vi.fn(() => 3), getDuration: vi.fn(() => 100), seekTo: vi.fn(),
  getVolume: vi.fn(() => 98), setVolume: vi.fn(), isMuted: vi.fn(() => false),
  mute: vi.fn(), unMute: vi.fn(),
});

describe('watch player shortcuts', () => {
  it('uses the available playback speeds without assuming a fixed increment', () => {
    const player = { ...makePlayer(), getAvailablePlaybackRates: () => [2, 0.5, 1, 1.5], getPlaybackRate: () => 1, setPlaybackRate: vi.fn() };
    expect(runPlaybackShortcut(player, '>')).toBe(true);
    expect(player.setPlaybackRate).toHaveBeenLastCalledWith(1.5);
    expect(runPlaybackShortcut(player, '<')).toBe(true);
    expect(player.setPlaybackRate).toHaveBeenLastCalledWith(0.5);
    expect(acceptsPlayerShortcut(new KeyboardEvent('keydown', { key: '>', shiftKey: true }))).toBe(true);
  });

  it('accepts question mark on shifted keyboards without consuming ordinary shifted letters', () => {
    expect(acceptsPlayerShortcut(new KeyboardEvent('keydown', { key: '?', shiftKey: true }))).toBe(true);
    expect(acceptsPlayerShortcut(new KeyboardEvent('keydown', { key: '?', ctrlKey: true }))).toBe(false);
    expect(acceptsPlayerShortcut(new KeyboardEvent('keydown', { key: 'K', shiftKey: true }))).toBe(false);
  });

  it('toggles playback without toggling again on key repeat', () => {
    const player = makePlayer();
    expect(runPlaybackShortcut(player, 'K')).toBe(true);
    expect(runPlaybackShortcut(player, 'k', true)).toBe(true);
    expect(player.pauseVideo).toHaveBeenCalledTimes(1);
  });

  it('clamps seek and volume and supports percentage jumps', () => {
    const player = makePlayer();
    runPlaybackShortcut(player, 'j');
    expect(player.seekTo).toHaveBeenCalledWith(0, true);
    runPlaybackShortcut(player, '8');
    expect(player.seekTo).toHaveBeenCalledWith(80, true);
    runPlaybackShortcut(player, 'ArrowUp');
    expect(player.setVolume).toHaveBeenCalledWith(100);
  });

  it('does not consume unrecognized keys or unavailable duration', () => {
    const player = makePlayer();
    expect(runPlaybackShortcut(player, 'x')).toBe(false);
    vi.mocked(player.getDuration).mockReturnValue(0);
    expect(runPlaybackShortcut(player, 'l')).toBe(false);
  });

  it('leaves shortcuts with modifiers and editable controls alone', () => {
    expect(acceptsPlayerShortcut(new KeyboardEvent('keydown', { key: 't', ctrlKey: true }))).toBe(false);
    const input = document.createElement('input');
    const event = new KeyboardEvent('keydown', { key: 't' });
    input.addEventListener('keydown', e => expect(acceptsPlayerShortcut(e)).toBe(false));
    input.dispatchEvent(event);
  });
});
