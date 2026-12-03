export type TvChapter = { startSeconds: number; title: string };

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

/** Read editorial timestamps only for the current video, without trusting arbitrary metadata. */
export function readTvChapters(metadata: unknown, youtubeId: string, durationSeconds?: number | null): TvChapter[] {
  if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) return [];
  const raw = record(record(metadata).chapters_by_video)[youtubeId];
  if (!Array.isArray(raw)) return [];
  const chapters = new Map<number, TvChapter>();
  const limit = typeof durationSeconds === 'number' && Number.isFinite(durationSeconds) && durationSeconds > 0
    ? durationSeconds : Infinity;
  for (const value of raw.slice(0, 200)) {
    const { start_seconds: startSeconds, title } = record(value);
    if (typeof startSeconds !== 'number' || !Number.isSafeInteger(startSeconds) ||
        startSeconds < 0 || startSeconds > 9999999 || startSeconds >= limit ||
        typeof title !== 'string' || !title.trim() || chapters.has(startSeconds)) continue;
    chapters.set(startSeconds, { startSeconds, title: title.trim().slice(0, 200) });
  }
  return [...chapters.values()].sort((a, b) => a.startSeconds - b.startSeconds);
}
