# Tube O2 analysis queue pilot

The public `video_analysis_jobs` table has a producer in `enrich-video` but, as audited on 30 November 2026, no scheduled Tube O2 consumer. FACODI v2 functions serve a different workflow and must not be invoked as a substitute.

The `process-tube-analysis-job` Edge Function is an explicitly invoked pilot. It requires a verified editor/admin JWT, accepts one existing v2 job UUID, checks that the video has a real title and no curricular playlist membership, and claims the row using compare-and-set on status and updated_at. The current limits are 2 requests/minute and 25/day per operator, three attempts per job, one audiovisual provider request per attempt (45-second provider timeout, no SDK retries). Existing provider configuration is reused.

Call with an authenticated editorial session and JSON `{"jobId":"<existing UUID>"}`. Do not use service-role credentials from a browser. A completed job records provider-returned summary, topics, and confidence in `metadata.tubeAnalysis`, explicitly not published to the catalog. Insufficient evidence/provider failures become recoverable_error. Unresolved titles and curricular jobs remain untouched.

Do not schedule bulk processing yet. First deploy the approved bundle with JWT verification, validate unauthenticated/ordinary-user rejection, then validate one existing eligible job with an authorized editorial session. Confirm claim/finish state, evidence quality, and catalog preservation. A stranded processing job (for example if the runtime stops before final write) must be inspected before an operator resets it; do not steal active claims. Automatic scheduling and publication remain separate acceptance steps, not implied by this pilot.
