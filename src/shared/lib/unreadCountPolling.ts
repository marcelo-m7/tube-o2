/**
 * Keep a bounded fallback when realtime is unavailable. A live subscription
 * refreshes on changes and reconnect; use a slower safety poll while connected.
 */
export function unreadCountPollingInterval(enabled: boolean, realtimeConnected: boolean): number | false {
  if (!enabled) return false;
  return realtimeConnected ? 300_000 : 30_000;
}

/** Preserve the fast fallback for open conversations when realtime is unavailable. */
export function conversationPollingInterval(enabled: boolean, realtimeConnected: boolean): number | false {
  if (!enabled) return false;
  return realtimeConnected ? 120_000 : 15_000;
}
