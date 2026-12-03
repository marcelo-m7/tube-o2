import { describe, expect, it } from 'vitest';
import { unreadCountPollingInterval, conversationPollingInterval } from './unreadCountPolling';

describe('unread count polling', () => {
  it('does not poll without a signed-in user', () => {
    expect(unreadCountPollingInterval(false, false)).toBe(false);
    expect(unreadCountPollingInterval(false, true)).toBe(false);
  });
  it('preserves the original 30s interval during connection failure', () => {
    expect(unreadCountPollingInterval(true, false)).toBe(30_000);
  });
  it('uses a five-minute safety poll only when realtime is connected', () => {
    expect(unreadCountPollingInterval(true, true)).toBe(300_000);
  });
});


describe('conversation polling', () => {
  it('only polls an enabled conversation', () => {
    expect(conversationPollingInterval(false, false)).toBe(false);
    expect(conversationPollingInterval(false, true)).toBe(false);
  });
  it('keeps the fast fallback while disconnected', () => {
    expect(conversationPollingInterval(true, false)).toBe(15_000);
  });
  it('uses a slow safety poll while realtime is subscribed', () => {
    expect(conversationPollingInterval(true, true)).toBe(120_000);
  });
});
