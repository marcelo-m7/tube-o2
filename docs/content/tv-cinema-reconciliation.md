# Cinema reconciliation — batch 2

This research batch adds ten candidate references: six Brazilian films (four fiction features and two documentaries) and four NFB documentaries. See [batch 2](tv-cinema-candidates-brazil-documentaries.json). The first batch is tracked in PR #179. This independent file avoids conflicts while its CI retry is pending. Candidate IDs were checked against that first manifest, not against production.

## Admission order

1. Restore authorized database access and read current public TV cinema collections and memberships; do not retry an indefinitely timing-out connection.
2. For each exact YouTube ID, verify the original source link, full-film identity, current public status, embeddability and regional availability using an authorized YouTube player or API. Respect any restrictions and retain unavailable items as pending. The producer-linked but inaccessible Real Beleza, Ilha das Flores and Esta Não É a Sua Vida need further verification.
3. Reconcile exact IDs with existing videos and collection memberships; reuse existing records. Review near-duplicate titles and distinct cuts manually. Do not copy film-runtime values into video-duration fields.
4. Use existing authorized catalog write paths to add only eligible missing links to compatible public non-academic cinema collections; never overwrite existing editorial tags wholesale. Avoid broad new categories just to fit a candidate.
5. Read back inserted associations and report actual counts. Verify the Films tab, filtered shelves and playback with the official YouTube player. Record unavailable sources separately, not as published films.

The Supabase read-only count query timed out again on 2026-12-02. No catalog changes or claims of publication are made by this documentation.
