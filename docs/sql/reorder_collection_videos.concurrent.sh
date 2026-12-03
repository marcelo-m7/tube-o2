#!/usr/bin/env bash
# Execute ONLY against the disposable service from collection-order-sql.yml.
set -euo pipefail
: "${PG_CONTAINER:?disposable PostgreSQL container required}"
psql_in_container() {
  docker exec -i "$PG_CONTAINER" psql -X -v ON_ERROR_STOP=1 -U postgres -d collection_order_test "$@"
}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# The fixture assertions leave collection 1 in [A,B,C] order.
psql_in_container >"$tmp/first.log" 2>&1 <<'SQL' &
SET application_name = 'o2-reorder-first';
SET statement_timeout = '30s';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
SELECT public.reorder_collection_videos(
 '10000000-0000-0000-0000-000000000001',
 ARRAY['30000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000003']::uuid[],
 ARRAY['30000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000001']::uuid[]
);
SELECT pg_sleep(12);
COMMIT;
SQL
first=$!
# Confirm first transaction holds the lock before launching the competing request.
wait_for_activity() {
  local name=$1 event=$2
  for ((i=0;i<60;i++)); do
    if [[ "$(psql_in_container -Atc "SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='$name' AND wait_event='$event')")" == t ]]; then
      return 0
    fi
    sleep 0.1
  done
  return 1
}
wait_for_activity o2-reorder-first PgSleep || { cat "$tmp/first.log"; exit 1; }
psql_in_container >"$tmp/second.log" 2>&1 <<'SQL' &
SET application_name = 'o2-reorder-second';
SET statement_timeout = '30s';
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',false);
DO $$
BEGIN
 PERFORM public.reorder_collection_videos(
  '10000000-0000-0000-0000-000000000001',
  ARRAY['30000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000003']::uuid[],
  ARRAY['30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000003']::uuid[]
 );
 RAISE EXCEPTION 'concurrent stale request accepted';
EXCEPTION WHEN serialization_failure THEN
 RAISE NOTICE 'concurrent stale request rejected';
END $$;
SQL
second=$!
wait_for_activity o2-reorder-second advisory || { cat "$tmp/first.log" "$tmp/second.log"; exit 1; }
wait "$first" || { cat "$tmp/first.log"; exit 1; }
wait "$second" || { cat "$tmp/second.log"; exit 1; }
grep -q 'concurrent stale request rejected' "$tmp/second.log"
psql_in_container <<'SQL'
DO $$ BEGIN
 IF (SELECT array_agg(video_id ORDER BY position) FROM public.playlist_videos WHERE playlist_id='10000000-0000-0000-0000-000000000001') IS DISTINCT FROM
 ARRAY['30000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000001']::uuid[]
 THEN RAISE EXCEPTION 'concurrent request changed committed order'; END IF;
END $$;
SQL
echo 'Concurrent RPC serialization assertion passed'
