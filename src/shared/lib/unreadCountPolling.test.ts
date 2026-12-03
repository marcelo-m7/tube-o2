import { describe, expect, it } from 'vitest';
import { unreadCountPollingInterval } from './unreadCountPolling';

describe('unread count polling', () => {
  it('does not poll without a signed-in user', () => {
    expect(unreadCountPollingInterval(false, false)).toBe(false);
    expect(unreadCountPollingInterval(false, true)).toBe(false);
  });
  it('preserves the original 30s interval during connection failure', () => {
    expect(unreadCountPollingInterval(true, false)).toBe(30_000);
  });
  it('uses a two-minute safety poll only when realtime is connected', () => {
    expect(unreadCountPollingInterval(true, true)).toBe(120_000);
  });
});
