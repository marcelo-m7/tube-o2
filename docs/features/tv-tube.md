# TV Tube

Dedicated /tv-tube catalog built on existing public, non-academic collections with metadata.section = "tv-tube". Grouped by metadata.series, ordered by season, and prioritized by editorial_priority. No separate video catalog or re-hosted video content. Counts are video references, not verified complete seasons.

## Artwork

In a TV Tube collection's edit form, enter a direct public HTTPS image URL in **Cover image URL**. The address is stored as `metadata.tv_cover_url`. Use images you are allowed to display publicly. Leave the field blank to use the existing thumbnail. The browser also switches to that thumbnail if the cover cannot be loaded.

## Program navigation

Each exact series name has a shareable `/tv-tube?program=...` view with seasons and specials. The catalog search is stored in the URL (`q`). Collection details link back to the corresponding program. Unknown programs show an empty state without inventing entries.

## Films

The Films tab at `/tv-tube?view=films` lists individual videos from public TV Tube collections whose `metadata.format` is `cinema`. Headings follow the editorial `collection_kind`. A title opens the player with its collection context. The search matches titles and collection names.

## Personal shelves

`A minha TV` reuses existing collection follows (including existing notification semantics); follow/unfollow remains on collection details. Continue watching uses manually marked watched videos in the existing player context, with account-scoped cache keys and a bounded recent lookup. Educational progress and public TV progress are separated. The shelf links back to a collection and its next unwatched video; this is not automatic timestamp resume. No new tables or RLS policies.

## Genre discovery

Shows use localized, overlapping genre facets from existing editorial tags. The URL `genre` filter combines with `q` and `program`. Counts represent public show collections in the current program scope, not individual films or verified playback. Unknown values are ignored; untagged shows remain in the unfiltered catalog. The Films tab keeps its independent search and catalog. No database or cover-generation changes.
