/** Cumulative views are a separate discovery signal, never a weekly reaction ranking. */
export function popularFallback<T extends {id: string; youtube_id: string; title: string; view_count: number | null}>(videos: readonly T[], limit = 3): T[] {
  const seen = new Set<string>();
  return [...videos].sort((a,b) => (b.view_count ?? 0) - (a.view_count ?? 0) || a.id.localeCompare(b.id)).filter(video => {
    if ((video.view_count ?? 0) <= 0 || !video.title?.trim() || video.title.trim() === video.youtube_id || seen.has(video.youtube_id)) return false;
    seen.add(video.youtube_id);
    return true;
  }).slice(0, Math.max(0, limit));
}
