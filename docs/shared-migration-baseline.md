# Shared Supabase migration baseline

Audit: 2026-12-03. Tube O2 and FACODI share the hosted database. This repository's migration directory is a **partial, project-scoped history**, not a standalone fresh-install baseline for the entire database.

## Verified state

- At commit `08a40f164f99b91664e4a6c736700c1ca6d0a710`, all 12 SQL migration versions in `supabase/migrations/` were present in the hosted migration history.
- The remote history contained 621 entries at the time of this audit. Other applications can advance this number independently.
- The historical `tube` schema had 24 tables with RLS enabled and one view; nine foreign keys from that schema referenced `public` or `facodi`.
- The trigger privilege correction from PR #193 was already applied remotely. It was restored to version control with its original version and SQL, not rerun.

## Historical dependency chain (already applied remotely)

| Version | Name |
| --- | --- |
| 20260610132523 | tube_foundation_phase1_big_bang |
| 20260610132637 | tube_curation_queue_reviewed_by_index |
| 20260610133427 | tube_facodi_publication_bridge_phase2 |
| 20260610133522 | tube_facodi_publications_published_by_index |
| 20260610135101 | tube_publish_jobs_queue_phase3 |
| 20260610135541 | tube_publish_job_reconciliation_phase3b |
| 20260610140333 | tube_legacy_backfill_foundation_phase4a |
| 20260610140632 | tube_legacy_backfill_visibility_fix_phase4b |
| 20260610140951 | tube_legacy_backfill_playlist_priority_fix_phase4c |

These nine versions are absent from this repository's migration directory. Their presence in the hosted ledger does not prove that the local repository can initialize a clean database. The chain includes cross-schema prerequisites and successive replacements of a legacy backfill function; copying or executing just this subset is not a safe baseline repair.

## Release procedure

1. Confirm the repository, target project and exact release commit.
2. Compare the version prefixes of the SQL files against the target migration ledger (for example via the connected Supabase list_migrations operation, or the CLI's read-only migration listing).
3. Review any local version missing remotely individually, including prerequisites, transaction behavior, RLS/grants and effects on FACODI. Test actual pending migrations against an appropriate non-production baseline before deployment.
4. Treat remote-only versions as historical reconciliation work. Coordinate a complete baseline with the shared schema owners; recover original SQL and versions rather than inventing timestamps.
5. Never run a blanket migration push, history repair or database reset on the shared production database to eliminate a version mismatch. Do not mark an unapplied migration as applied.
6. Verify the resulting ledger and relevant database behavior after a reviewed migration. Record the release commit and checks in the pull request.

The audit is read-only. This document does not apply migrations, change the migration ledger, grant access, or create a standalone database baseline.
