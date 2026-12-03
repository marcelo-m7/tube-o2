/**
 * Keep a bounded fallback when realtime is unavailable. A live subscription
 * refreshes on changes and reconnect; use a slower safety poll while connected.
 */
export function unreadCountPollingInterval(enabled: boolean, realtimeConnected: boolean): number | false {
  if (!enabled) return false;
  return realtimeConnected ? 120_000 : 30_000;
}
