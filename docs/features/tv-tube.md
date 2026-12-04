# TV Tube

Dedicated /tv-tube catalog built on existing public, non-academic collections with metadata.section = "tv-tube". Grouped by metadata.series, ordered by season, and prioritized by editorial_priority. No separate video catalog or re-hosted video content. Counts are video references, not verified complete seasons.

## Artwork

In a TV Tube collection's edit form, enter a direct public HTTPS image URL in **Cover image URL**. The address is stored as `metadata.tv_cover_url`. Use images you are allowed to display publicly. Leave the field blank to use the existing thumbnail. The browser also switches to that thumbnail if the cover cannot be loaded.

## Program navigation

Each exact series name has a shareable `/tv-tube?program=...` view with seasons and specials. The catalog search is stored in the URL (`q`). Collection details link back to the corresponding program. Unknown programs show an empty state without inventing entries.

## Progressive show discovery and DiaTV

The unfiltered home renders at most six multi-collection show rails with eight posters each, plus bounded nostalgia, DiaTV and standalone previews. The complete show directory is available at `/tv-tube?browse=all`; the DiaTV universe is available at `/tv-tube?universe=diatv`. DiaTV membership requires the explicit DiaTV tag or a public HTTPS official programme URL on diatv.live, in addition to the existing public, non-academic TV Tube admission rules. Search, genre and program navigation operate on the full loaded catalog in the current universe. Directory, search and program grids initially render 24 posters, with an explicit load-more control; changing the scope or filters resets the visible window. The Films tab is unaffected. This bounds DOM rendering. TV Tube list queries additionally project only display metadata using PostgREST JSON paths, retaining individual film evidence for film classification and search. Full collection detail/edit queries remain unchanged, including editorial provenance. Unbounded TV list reads fetch 500-row pages with a stable activity/id order and reject incomplete reads on error. Search still operates over the complete loaded summary catalog, not server-side search pagination.

For editorial imports, TV Tube collections must have `is_public=true`, `is_ordered=false`, null course/unit codes and `metadata.section="tv-tube"`. The ordered flag denotes an educational path in the current UI; episode playback sequence remains in `playlist_videos.position`. Do not change that sequence just to make a collection discoverable. Keep private duplicates archived.

## Films

The Films tab at `/tv-tube?view=films` lists individual videos from public TV Tube collections whose `metadata.format` is `cinema`. Headings follow the editorial `collection_kind`. A title opens the player with its collection context. The search matches titles and collection names.

## Personal shelves

`A minha TV` reuses existing collection follows (including existing notification semantics); follow/unfollow remains on collection details. Continue watching uses manually marked watched videos in the existing player context, with account-scoped cache keys and a bounded recent lookup. Educational progress and public TV progress are separated. The shelf links back to a collection and its next unwatched video; this is not automatic timestamp resume. No new tables or RLS policies.

## Genre discovery

Shows use localized, overlapping genre facets from existing editorial tags. The URL `genre` filter combines with `q` and `program`. Counts represent public show collections in the current program scope, not individual films or verified playback. Unknown values are ignored; untagged shows remain in the unfiltered catalog. The Films tab keeps its independent search and catalog. No database or cover-generation changes.

## Year and format discovery

The `year` and `format` URL parameters combine with existing genre, program, universe and search filters. Year is read only from explicit editorial metadata; unknown dates are separately selectable, never inferred from titles or import dates. Formats group existing `collection_kind` values into episodes, archives, specials, extras, clips, music and other. Counts reflect the current program/universe before filters. The Films tab remains independent. No extra API request is needed; the TV summary projection includes the small year field.

## Programme credits

The `credit` URL parameter filters shows by explicit programme-level presenter, regular panelist or regular judge names from `metadata.editorial_people`. Counts use distinct names per collection in the current programme/universe scope. Guest appearances (including guest judges), tags, uploader and inferred authorship are not used; uncredited collections remain visible without the filter. Credits may refer to a parent programme for extras, not individual episode appearances. The lightweight catalog projection includes the credit array, not the supporting audit evidence. The Films tab is independent.

## Film shelves

Unfiltered Films displays horizontal editorial shelves by actual collection format (features, shorts, documentaries, other cinema). Each previews up to 16 distinct films, with the total number of matching titles and a persistent View all / Back to carousel control. Full grids and search results are static and contain all matching titles; searching can find a title via an alternative collection even if its canonical shelf used another collection. Films retain their original collection-context links and thumbnails. Automatic advancement uses the shared carousel at a seven-second interval, paused when out of view, hidden, focused, hovered, dragged, manually paused or reduced motion is requested. It does not autoplay video. No new queries, covers or schema changes.

A stable featured film is displayed above the unfiltered shelves when at least three distinct films exist, preferring actual artwork in editorial format order. The feature links directly to the player with collection context, uses existing thumbnails and fallback, and displays duration only when known. Search hides the feature. No automatic trailer playback or generated cover artwork.

## Film resume shelf

Films shows up to six recently watched, unfinished titles when optional local playback history is enabled. Match the current public cinema catalog by internal video ID and YouTube source; discard invalid or out-of-range timestamps and unavailable catalog entries. Use current titles, thumbnails and collection-context playback URLs with the saved time. The shelf is static and hidden during search; removing an entry only clears its local history record. Guest and account scopes remain separated, and history is not synchronized to the backend. No extra API queries or autoplay. The player remains responsible for recording and clearing completed playback positions.

## Editorial film themes

Film themes are overlapping facets derived from exact, normalized editorial collection tags (plus the explicit documentary format). Only themes with at least one matching title are displayed; a selected empty theme remains removable. Counts deduplicate video IDs and source IDs, and do not imply individually verified genres or playback. `filmTheme` is a shareable URL filter independent of show `genre`; combine with `q`. Filtering occurs before deduplication and keeps the matching collection context. Filtered results use static grids and hide the featured and resume shelves. Untagged titles remain available under All films. No new query, classification inference or database changes.

## Editorial admission queue — 2026-12-02

See [cinema candidates](../content/tv-cinema-candidates.json). This is an evidence-bearing research queue, not a seed or a claim that titles were published. The direct Supabase connection timed out; no reconciliation or insert was performed. Three exact YouTube uploads are attributed to verified Blender channels; other entries need the exact official upload or additional verification. Do not copy third-party reposts just because the original work is open licensed. Before admission, validate current public/embeddable status through the official YouTube API or authorized player, identify full film rather than trailer or excerpt, match existing videos by exact youtube_id (and review title variants), reuse an existing public non-academic cinema collection where appropriate, and preserve existing metadata and associations. Use the existing authorized write path; do not bypass RLS or create duplicate videos or playlist links. Only publish counts verified by a read-back. If unavailable, keep the candidate pending. Never automatically add the proposed theme tags to heterogeneous collections. No video files are hosted or copied. Prioritize balancing this animation-heavy first queue with Brazilian independent features and documentaries in the next discovery round.
