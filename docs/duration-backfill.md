# Duration metadata maintenance

Run `bun run videos:durations:dry-run --limit 50` first with the existing server-side credentials. Explicit `--dry-run` always overrides `--write`. Review the report before using `bun run videos:durations:backfill --limit 50`. Continue a sweep with `--after <next_after>` from the report; a null cursor marks the end. Use the same cursor for the corresponding dry-run and write batch. Failed/skipped candidates can be retried in a later sweep from the beginning. Conditional updates only fill missing/nonpositive durations for the same YouTube ID; no existing positive duration is replaced. No schema changes. Respect upstream rate limits and do not bypass access restrictions.

## TV Tube scoped maintenance

The hosted database is shared with FACODI. To target only the TV Tube category, use its confirmed category UUID on both the dry-run and write commands:

```sh
bun run videos:durations:dry-run --category-id b9dbc86d-d729-4f4f-871c-13f2e64c8681 --limit 25
# Only after reviewing the dry-run report:
bun run videos:durations:backfill --category-id b9dbc86d-d729-4f4f-871c-13f2e64c8681 --limit 25
```

Keep the same category, cursor and limit when moving between dry-run and write. The category is included in the report and in the conditional update predicate, so a video moved out of the category after selection is not modified. The option is optional for existing whole-catalog operations. Do not retry access-restricted sources aggressively; unresolved durations remain unknown.
