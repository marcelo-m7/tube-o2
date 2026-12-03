# Periodic playlist totals reconciliation — rollout decision and rollback

Status: laboratory candidate, not an installed migration. Refs #229, #238, #241.

## Decision
Prefer a bounded periodic repair for the current catalog over a new permanent event queue. Keep existing writer triggers and ACL untouched. Repair only video_count and total_duration_seconds; do not write editorial cover fields. The queue alternative remains documented if scale later requires it.

## Production prerequisites
- Confirm target project and schema with read-only introspection. Real playlist/video IDs are UUID; existing FACODI guard, normalization and updated_at triggers still execute on playlist updates.
- Confirm actual private schema and existing function names/owners; do not reuse or revoke existing schema privileges indiscriminately.
- Use an invoker function executable only by the approved maintenance role; do not expose a public RPC or grant application roles privileges. Test actual role and RLS behavior in staging, including study playlists.
- Use a CLI-generated migration; include explicit preflight and rollback. Validate Supabase advisors and migration history. No new extension required (pg_cron already installed).
- Run a bounded manual staging invocation, check counts, totals, covers, and side effects; use dedicated READ COMMITTED transactions with statement timeout. Verify concurrent membership moves and locked rows; no global write lock.
- Initial proposed cadence: every five minutes, at most 100 inconsistent collections per invocation. This is a conservative proposed setting, not a measured SLA. Use a uniquely named cron job, avoid overlapping runs and configure monitoring of failures, runtime and remaining mismatches. Validate runtime on real data before increasing frequency.

## Deployment and verification
1. Install only the reviewed function in a private schema through a recorded migration; no scheduler at first.
2. Run read-only baseline audit, then one authorized bounded invocation. Re-audit and verify that no unrelated columns changed beyond existing trigger side effects.
3. Enable the reviewed job only when the staging contract passes. Observe runs and backlog. If recurring scans are expensive, reconsider the queue architecture rather than increasing frequency blindly.
4. Keep #229 open until production reconciliation and rollback are verified. This is mitigation for stale totals, not a proof that all existing writer-to-writer deadlocks disappear.

## Rollback
Disable/unschedule the uniquely identified new job first, then remove only the newly installed function through a recorded rollback migration. Do not drop shared schemas/extensions, alter original writer triggers, or revert correct reconciled totals. Confirm no job remains active and perform a read-only consistency audit. If a reconciliation transaction fails, its writes roll back atomically. Use current source rows to repair any remaining discrepancy, not an old snapshot.

## Evidence and limits
Production read-only scan: 566 ms once, 427 collections, no mismatches at that moment. This is not a sustained benchmark. The fixture approximates UUIDs and the FACODI guard but does not replace full staging validation. No DDL or cron schedule installed by this PR.
