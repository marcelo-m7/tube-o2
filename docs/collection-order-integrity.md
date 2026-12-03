# Atomic collection ordering — release gate

Read-only production audit (2026-12-03, Open2 project):

- 1,892 playlist-video associations; positions range 0–2,603.
- 13 duplicated (playlist_id, position) groups across 8 collections. Gaps are not automatically errors.
- Unique membership constraint: (playlist_id, video_id). No unique position constraint.
- The current client issues multiple independent UPDATE requests. There is no existing reorder RPC.
- Legacy insert/update/delete policies accept any collaborator membership, not specifically the editor role. Current collaborator rows: 4 editors, no other role observed. The UI distinguishes editors and viewers, so direct API policies need a separate authorization review before viewer invitations are relied upon.
- The FACODI-specific policies and helper functions also govern educational playlists. Do not widen these permissions or normalize historical content indiscriminately.
- Insert trigger calculates MAX(position)+1 only when position is null. Existing insert/delete/direct-update paths do not acquire a shared per-playlist lock.

## Candidate

`reorder_collection_videos.candidate.sql` is intentionally outside supabase/migrations. It uses SECURITY INVOKER, explicit authentication and ownership/editor/FACODI eligibility, exact snapshot validation, an advisory transaction lock and a set-based update with row-count verification. A failed operation rolls back its writes. The RPC does not by itself fix legacy direct-write policies or serialize concurrent inserts from older clients. Existing rows with tied positions use video UUID as a deterministic secondary ordering key; do not rewrite them without curatorial review.

## Rollout checklist

1. Run isolated PostgreSQL checks; repeat against a staging clone using real RLS policies and triggers. Verify owner, editor, viewer, unrelated authenticated user, anon and FACODI editor.
2. Test same-size stale reorder, duplicate/null/foreign/missing IDs, empty list, concurrent RPCs and concurrent legacy membership changes. Confirm transaction rollback on trigger error.
3. Review direct-write RLS and coordinate locking with membership writers. Assess trigger overhead and verify deterministic ordering of current readers (position then video_id).
4. Generate the actual migration via Supabase CLI, review advisors and apply in staging before production. Verify grants and function signature. Reconcile migration history.
5. Update generated types and switch frontend to RPC passing expected order plus requested order. Treat 40001 as reload/retry; do not fall back to partial writes. Deploy DB before frontend.
6. Review eight affected collections individually; preserve editorial ordering. No automatic cleanup in this change.

No production data or schema writes were performed during the audit.

## Isolated test gate

The PR now includes a disposable PostgreSQL 15 service workflow, using synthetic UUIDs and a deliberately permissive legacy collaborator policy. It tests authorization, exact membership, stale snapshots, tied positions, empty collections, malformed arrays and statement rollback on trigger failure. This does not exercise the actual Supabase schema or all production trigger/policy interactions. A two-session test observes the second RPC waiting on the advisory lock, rejects its stale snapshot after the first commit and verifies the committed order. Legacy writers still require separate testing; passing this workflow is not deployment approval.

## Direct-write RLS hardening candidate

The production policy inventory was rechecked: the three legacy INSERT/UPDATE/DELETE policies still allow membership without an editor-role check. The candidate alters only these named policies, scopes them to authenticated, adds editor checks and an explicit UPDATE WITH CHECK. It leaves SELECT and the separate FACODI ALL policy intact. Direct-write regression tests assert viewer read access, zero affected rows for forbidden updates/deletes, rejected inserts, blocked cross-collection moves into unauthorized collections, and allowed owner/editor/FACODI editor writes. The fixture approximates the production schema; its grants, triggers and membership visibility are not a full clone. No Supabase development branch exists in the project at audit time, and no production DDL has been applied. Do not treat passing fixture tests as proof of production RLS compatibility.
