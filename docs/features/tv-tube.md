# TV Tube

Dedicated /tv-tube catalog built on existing public, non-academic collections with metadata.section = "tv-tube". Grouped by metadata.series, ordered by season, and prioritized by editorial_priority. No separate video catalog or re-hosted video content. Counts are video references, not verified complete seasons.

## Artwork

- Poster ratio 2:3; app renders the title and AI label over the art. Existing thumbnail remains the fallback.
- Admin explicitly confirms each generation. The function accepts a collection UUID, not a free-form prompt.
- Configure server-only OPENAI_API_KEY and TV_TUBE_COVER_ADMIN_IDS (comma-separated trusted auth user UUIDs) in Supabase secrets. An administrator profile alone is insufficient. Never place secrets in VITE_*.
- Uses gpt-image-2 (1024x1536, medium, WebP) through the image generation endpoint. Calls can incur provider charges. Generation is never triggered by visitors or catalog reads.
- Storage bucket tv-tube-covers is public-read for editorial assets, WebP only, 3 MiB maximum. Service-role uploads only. Versioned paths and long cache; metadata.tv_cover stores provenance. No private data is sent to the provider.
- Per-account, global and per-collection rate limits use the existing RPC; a conditional claim prevents concurrent generation. A ready cover is reused. On failure, the original thumbnail remains. No automatic regeneration or paid retries.
- Artwork is original editorial illustration, not official posters. No logos or celebrity likenesses requested. Review visual quality before broad rollout.

## Deploy and validate

1. Apply the migration (on the linked production project it was applied via MCP, version 20261201222049).
2. Deploy generate-tv-cover with verify_jwt=true. Do not push unrelated Supabase config.
3. Configure the admin allowlist and image API secret in the dashboard.
4. Sign in as an allowed admin, explicitly generate one cover, check Storage, metadata, fallback, public rendering and rate limits. Test denial for an unauthorized account. A generation test incurs provider cost.
5. Run Bun typecheck, lint, Vitest and build, then verify desktop/mobile navigation and keyboard focus.

## Program navigation

Each exact series name has a shareable `/tv-tube?program=...` view with seasons and specials. The catalog search is stored in the URL (`q`). Collection details link back to the corresponding program. Unknown programs show an empty state without inventing entries.

## Personal shelves

`A minha TV` reuses existing collection follows (including existing notification semantics); follow/unfollow remains on collection details. Continue watching uses manually marked watched videos in the existing player context, with account-scoped cache keys and a bounded recent lookup. Educational progress and public TV progress are separated. The shelf links back to a collection and its next unwatched video; this is not automatic timestamp resume. No new tables or RLS policies.

## Configuration diagnostic

In the AI Cover Studio, use **Check configuration** before generating the first image. The authenticated admin-only `action: check` verifies the explicit server allowlist, presence of the provider secret and public WebP bucket settings. It never calls the image API, consumes generation quotas, writes a playlist or reveals secrets. A successful check is not proof of provider access, account balance or real image generation. If authorization or configuration is missing, set the relevant secret in the Supabase dashboard, then repeat the check. Generation remains an explicit separate action.

## Genre discovery

The TV catalog offers overlapping, localized genre facets derived from existing editorial tags. The URL `genre` filter combines with `q` and `program`. Facet counts reflect visible collections, not unique videos or verified playback. Unknown genre values are ignored, and untagged collections remain in the unfiltered catalog. No database changes or cover generation required.
