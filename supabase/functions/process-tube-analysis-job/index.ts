import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { GeminiClient } from '../_shared/gemini-client.ts';
import { hasMeaningfulVideoTitle, isProvisionalSummary, normalizeEditorialTags } from '../_shared/legacy-fast-enrichment.ts';
import { checkEdgeRateLimit } from '../_shared/rate-limit.ts';
import { errorResponse, jsonResponse, optionsResponse } from '../_shared/http.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ATTEMPTS = 3;

function metadataObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

// One explicitly selected Tube O2 job per authenticated editorial request.
// No implicit FACODI curriculum processing or automatic publication.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return optionsResponse(req);
  if (req.method !== 'POST') return errorResponse(req, 405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return errorResponse(req, 401, 'UNAUTHORIZED', 'Missing authorization');
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const geminiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
  if (!url || !key || !geminiKey) return errorResponse(req, 503, 'MISSING_ENVIRONMENT', 'Analysis provider unavailable');
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: identity, error: identityError } = await admin.auth.getUser(token);
  if (identityError || !identity.user) return errorResponse(req, 401, 'UNAUTHORIZED', 'Invalid authorization');
  const { data: profile, error: profileError } = await admin.from('profiles').select('role').eq('id', identity.user.id).maybeSingle();
  if (profileError) return errorResponse(req, 500, 'ROLE_LOOKUP_FAILED', 'Unable to verify role');
  if (!profile || !['editor', 'admin'].includes(profile.role)) return errorResponse(req, 403, 'FORBIDDEN', 'Editor or administrator required');

  const body = await req.json().catch(() => null);
  const jobId = typeof body?.jobId === 'string' ? body.jobId.trim() : '';
  if (!UUID.test(jobId)) return errorResponse(req, 400, 'INVALID_JOB_ID', 'A valid jobId is required');

  try {
    const rate = await checkEdgeRateLimit(admin, {
      functionName: 'process-tube-analysis-job',
      userId: identity.user.id,
      windows: [{ windowSeconds: 60, maxRequests: 2 }, { windowSeconds: 86400, maxRequests: 25 }],
    });
    if (!rate.allowed) return errorResponse(req, 429, 'RATE_LIMIT', 'Analysis rate limit exceeded', { retryAfterSeconds: rate.retryAfterSeconds });
    const { data: job, error: jobError } = await admin.from('video_analysis_jobs').select('*').eq('id', jobId).eq('provider', 'v2').maybeSingle();
    if (jobError) throw jobError;
    if (!job) return errorResponse(req, 404, 'JOB_NOT_FOUND', 'Job not found');
    if (!['pending', 'recoverable_error'].includes(job.status)) return errorResponse(req, 409, 'JOB_NOT_READY', 'Job is not pending or retryable');
    const { data: video, error: videoError } = await admin.from('videos').select('id,youtube_id,title,description,language').eq('id', job.video_id).single();
    if (videoError || !video) return errorResponse(req, 404, 'VIDEO_NOT_FOUND', 'Video not found');
    if (!/^[a-zA-Z0-9_-]{11}$/.test(video.youtube_id) || !hasMeaningfulVideoTitle(video.title, video.youtube_id)) {
      return errorResponse(req, 409, 'VIDEO_METADATA_UNAVAILABLE', 'Recover the original video metadata before analysis');
    }
    const { data: memberships, error: membershipError } = await admin.from('playlist_videos').select('playlist_id').eq('video_id', video.id);
    if (membershipError) throw membershipError;
    const playlistIds = (memberships ?? []).map(row => row.playlist_id);
    if (playlistIds.length) {
      const { data: curricular, error } = await admin.from('playlists').select('id').in('id', playlistIds).or('course_code.not.is.null,unit_code.not.is.null').limit(1);
      if (error) throw error;
      if (curricular?.length) return errorResponse(req, 409, 'CURRICULAR_JOB', 'Curricular jobs are outside this Tube O2 pilot');
    }
    const previous = metadataObject(job.metadata);
    const previousAttempts = typeof previous.tubeAnalysisAttempts === 'number' ? previous.tubeAnalysisAttempts : 0;
    if (previousAttempts >= MAX_ATTEMPTS) return errorResponse(req, 409, 'ATTEMPT_LIMIT', 'Manual investigation required after three attempts');
    const attempt = previousAttempts + 1;
    const startedAt = new Date().toISOString();
    const claimId = crypto.randomUUID();
    const claimMetadata = { ...previous, tubeAnalysisAttempts: attempt, tubeAnalysisClaimId: claimId, tubeAnalysisStartedAt: startedAt };
    // Compare-and-set guards against concurrent workers claiming the same job.
    const { data: claimed, error: claimError } = await admin.from('video_analysis_jobs').update({
      status: 'processing', started_at: startedAt, completed_at: null, error_message: null, metadata: claimMetadata,
    }).eq('id', job.id).eq('status', job.status).eq('updated_at', job.updated_at).select('id').maybeSingle();
    if (claimError) throw claimError;
    if (!claimed) return errorResponse(req, 409, 'CLAIM_CONFLICT', 'Another process changed this job');

    let outcome: Record<string, unknown>;
    let nextStatus: 'completed' | 'recoverable_error' = 'recoverable_error';
    let message: string | null = null;
    const client = new GeminiClient({ apiKey: geminiKey, model: Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash', timeout: 45000, maxRetries: 0 });
    try {
      const result = await client.analyzeYouTubeVideo({
        youtubeUrl: `https://www.youtube.com/watch?v=${video.youtube_id}`, title: video.title,
        description: video.description, language: video.language,
      });
      const summary = (result.summaryDescription ?? result.transcriptSummary ?? '').trim();
      const tags = normalizeEditorialTags(result.semanticTags);
      if (result.confidence < 0.7 || summary.length < 60 || isProvisionalSummary(summary) || tags.length < 2) {
        message = 'Provider returned insufficient audiovisual analysis';
        outcome = { confidence: result.confidence, reason: 'insufficient_evidence' };
      } else {
        nextStatus = 'completed';
        outcome = {
          source: 'gemini_youtube_url', confidence: result.confidence,
          summaryDescription: summary.slice(0, 420),
          shortSummary: !isProvisionalSummary(result.shortSummary) ? result.shortSummary?.slice(0, 420) : summary.slice(0, 420),
          semanticTags: tags, language: result.language, publicationStatus: 'not_published',
        };
      }
    } catch (error) {
      // Avoid storing provider messages that may contain credentials or raw content.
      message = 'Audiovisual provider request failed';
      outcome = { reason: 'provider_error', errorType: error instanceof Error ? error.name : 'unknown' };
    }
    const finishedAt = new Date().toISOString();
    const { data: finished, error: finishError } = await admin.from('video_analysis_jobs').update({
      status: nextStatus, provider_model: client.modelName, completed_at: nextStatus === 'completed' ? finishedAt : null,
      error_message: message, metadata: { ...claimMetadata, tubeAnalysisFinishedAt: finishedAt, tubeAnalysis: outcome },
    }).eq('id', job.id).eq('status', 'processing').eq('started_at', startedAt).eq('metadata->>tubeAnalysisClaimId', claimId).select('id,status').maybeSingle();
    if (finishError) throw finishError;
    if (!finished) return errorResponse(req, 409, 'FINISH_CONFLICT', 'Job changed during analysis');
    return jsonResponse(req, { jobId: job.id, status: nextStatus, publicationStatus: 'not_published', attempt });
  } catch (error) {
    console.error('[process-tube-analysis-job] database or worker error', error instanceof Error ? error.name : 'unknown');
    return errorResponse(req, 500, 'PROCESSING_ERROR', 'Unable to process analysis job');
  }
});
