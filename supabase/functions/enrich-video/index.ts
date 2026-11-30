import { serve } from "https://deno.land/std@0.190.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'
import {
  buildVideoSummary,
  deriveTags,
  isProvisionalSummary,
  normalizeEditorialTags,
  hasMeaningfulVideoTitle,
  normalizeLanguage,
  pickCategory,
  type LegacyFastCategory,
} from '../_shared/legacy-fast-enrichment.ts'
import {
  assignPlaylist,
  type PlaylistAssignmentPlaylist,
} from '../_shared/playlist-assignment.ts'
import {
  loadAssociationPlaylists,
  persistPlaylistAssignment,
} from '../_shared/association.ts'
import { OpenAIClient } from '../_shared/openai-client.ts'
import { GeminiClient } from '../_shared/gemini-client.ts'
import { errorResponse, jsonResponse, optionsResponse } from '../_shared/http.ts'
import { checkEdgeRateLimit } from '../_shared/rate-limit.ts'

const ENRICH_RATE_LIMIT_WINDOWS = [
  { windowSeconds: 60, maxRequests: 5 },
  { windowSeconds: 24 * 60 * 60, maxRequests: 50 },
]

class HttpError extends Error {
  status: number;
  code: string;
  recoverable: boolean;

  constructor(message: string, status: number, options: { code?: string; recoverable?: boolean } = {}) {
    super(message);
    this.status = status;
    this.code = options.code ?? 'HTTP_ERROR';
    this.recoverable = options.recoverable ?? status >= 500;
  }
}

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }

  return null;
}

function decodeHtml(value: string | null | undefined): string | null {
  const decoded = (value ?? '')
    .replace(/\\u0026/g, '&')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

  return decoded || null;
}

function extractMetaContent(html: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`<meta[^>]+name=["']${escaped}["'][^>]+content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]+property=["']${escaped}["'][^>]+content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+name=["']${escaped}["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+property=["']${escaped}["']`, 'i'),
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeHtml(match[1]);
  }

  return null;
}

function detectLanguage(...values: Array<string | null | undefined>): string {
  const text = values
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const portugueseSignals = [
    ' voce ',
    ' aula ',
    ' curso ',
    ' como ',
    ' para ',
    ' programador',
    ' calculo',
    ' integral',
    ' nessa ',
    ' por onde',
  ];
  const englishSignals = [
    ' the ',
    ' and ',
    ' with ',
    ' for ',
    ' beginners',
    ' course',
    ' tutorial',
    ' database',
    ' management',
    ' sql ',
  ];

  const padded = ` ${text} `;
  const portugueseScore = portugueseSignals.filter((signal) => padded.includes(signal)).length;
  const englishScore = englishSignals.filter((signal) => padded.includes(signal)).length;

  if (englishScore > portugueseScore) return 'en';
  if (portugueseScore > 0) return 'pt';
  return 'pt';
}

function isGenericYouTubeDescription(value: string | null | undefined): boolean {
  const normalized = (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  return normalized.includes('profitez des videos et de la musique') ||
    normalized.includes('enjoy the videos and music you love') ||
    normalized.includes('sube videos originales') ||
    normalized.includes('mettez en ligne des contenus originaux');
}

async function fetchPublicYouTubeMetadata(youtubeId: string): Promise<{
  title: string | null;
  channelName: string | null;
  description: string | null;
  durationSeconds: number | null;
  language: string | null;
}> {
  const empty = { title: null, channelName: null, description: null, durationSeconds: null, language: null };
  // oEmbed is the public, keyless metadata source for embeddable YouTube videos.
  // The player endpoint may reject requests in serverless environments.
  let title: string | null = null;
  let author: string | null = null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}&format=json`,
        { signal: controller.signal, headers: { accept: 'application/json' } },
      );
      if (response.ok) {
        const data = await response.json().catch(() => null) as { title?: string; author_name?: string } | null;
        title = decodeHtml(data?.title);
        author = decodeHtml(data?.author_name);
      } else {
        console.warn(`[enrich-video] YouTube oEmbed unavailable: ${response.status}`);
      }
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    console.warn('[enrich-video] YouTube oEmbed lookup failed:', compactErrorMessage(error));
  }

  let description: string | null = null;
  let durationSeconds: number | null = null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const playerResponse = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          'user-agent': 'Mozilla/5.0 Tube O2 public metadata fetcher',
          'x-youtube-client-name': '1',
          'x-youtube-client-version': '2.20240101.00.00',
        },
        body: JSON.stringify({
          context: { client: { clientName: 'WEB', clientVersion: '2.20240101.00.00' } },
          videoId: youtubeId,
        }),
      });
      if (playerResponse.ok) {
        const playerData = await playerResponse.json().catch(() => null) as {
          videoDetails?: {
            title?: string; author?: string; shortDescription?: string; lengthSeconds?: string;
          };
        } | null;
        const details = playerData?.videoDetails;
        if (details) {
          title ||= decodeHtml(details.title);
          author ||= decodeHtml(details.author);
          description = decodeHtml(details.shortDescription);
          const duration = Number.parseInt(details.lengthSeconds ?? '', 10);
          durationSeconds = Number.isFinite(duration) ? duration : null;
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    console.warn('[enrich-video] YouTube player lookup failed:', compactErrorMessage(error));
  }

  // As a last resort try HTML OpenGraph metadata, not an invented video title.
  if (!title || !description) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const response = await fetch(`https://www.youtube.com/watch?v=${youtubeId}`, {
          signal: controller.signal,
          headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0' },
        });
        if (response.ok) {
          const html = await response.text();
          title ||= extractMetaContent(html, 'og:title') ?? extractMetaContent(html, 'title');
          description ||= extractMetaContent(html, 'description') ?? extractMetaContent(html, 'og:description');
          const durationRaw = html.match(/"lengthSeconds"\s*:\s*"?(\d+)"?/)?.[1];
          if (durationSeconds === null && durationRaw) durationSeconds = Number.parseInt(durationRaw, 10);
        }
      } finally {
        clearTimeout(timer);
      }
    } catch (error) {
      console.warn('[enrich-video] YouTube HTML lookup failed:', compactErrorMessage(error));
    }
  }

  if (!hasMeaningfulVideoTitle(title, youtubeId)) title = null;
  if (isGenericYouTubeDescription(description) || isProvisionalSummary(description)) description = null;
  return {
    ...empty,
    title,
    channelName: author,
    description,
    durationSeconds,
    language: title || description ? detectLanguage(title, author, description) : null,
  };
}

async function updateSubmissionStatus(
  supabaseServiceRole: ReturnType<typeof createClient>,
  submissionId: string,
  values: Record<string, unknown>,
) {
  const { error } = await supabaseServiceRole
    .from('video_submissions')
    .update(values)
    .eq('id', submissionId);

  if (error) throw new Error(`Failed to update submission status: ${error.message}`);
}

async function safeUpdateSubmissionStatus(
  supabaseServiceRole: ReturnType<typeof createClient> | null,
  submissionId: string | null,
  values: Record<string, unknown>,
) {
  if (!supabaseServiceRole || !submissionId) return;

  try {
    await updateSubmissionStatus(supabaseServiceRole, submissionId, values);
  } catch (error) {
    console.error(`[enrich-video] ${error instanceof Error ? error.message : 'Unknown status update error'}`);
  }
}

type FastEnrichmentResult = {
  provider: 'openai' | 'gemini' | 'legacy_fast';
  providerModel: string | null;
  optimizedTitle: string;
  summaryDescription: string;
  shortSummary: string;
  semanticTags: string[];
  suggestedCategoryId: string | null;
  suggestedCategory: string | null;
  suggestedPlaylistId: string | null;
  suggestedPlaylistQuery: string | null;
  classificationConfidence: number | null;
  culturalRelevance: string;
  fallbackReason: string | null;
};

function normalizeSummary(value: string | null | undefined, fallback: string): string {
  const cleaned = (value ?? '').replace(/\s+/g, ' ').trim();
  return !isProvisionalSummary(cleaned) ? cleaned.slice(0, 420) : fallback;
}

function toFastLegacyResult(params: {
  title: string;
  videoTitle: string | null;
  description: string | null;
  channelName: string | null;
  youtubeId: string;
  language: string;
}): FastEnrichmentResult {
  const summary = buildVideoSummary({
    title: params.videoTitle,
    description: params.description,
    channelName: params.channelName,
    youtubeId: params.youtubeId,
  });

  return {
    provider: 'legacy_fast',
    providerModel: null,
    optimizedTitle: params.title,
    summaryDescription: summary,
    shortSummary: summary,
    semanticTags: deriveTags({
      title: params.videoTitle,
      description: params.description,
      channelName: params.channelName,
      language: params.language,
    }),
    suggestedCategoryId: null,
    suggestedCategory: null,
    suggestedPlaylistId: null,
    suggestedPlaylistQuery: null,
    classificationConfidence: null,
    culturalRelevance: 'Curadoria rapida sem analise externa',
    fallbackReason: 'ai_unavailable',
  };
}

function compactErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : 'unknown_error';
  return raw.replace(/\s+/g, ' ').trim().slice(0, 120);
}

async function computeFastEnrichment(params: {
  title: string;
  videoTitle: string | null;
  description: string | null;
  channelName: string | null;
  youtubeUrl: string;
  youtubeId: string;
  language: string;
  categories: Array<{ id: string; name: string; slug: string }>;
  playlists: PlaylistAssignmentPlaylist[];
}): Promise<FastEnrichmentResult> {
  const fallback = toFastLegacyResult({
    title: params.title,
    videoTitle: params.videoTitle,
    description: params.description,
    channelName: params.channelName,
    youtubeId: params.youtubeId,
    language: params.language,
  });

  // Prefer actual YouTube audio/video evidence over author-supplied metadata.
  // Gemini accepts public YouTube URLs without a YouTube Data API key.
  const videoGeminiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
  let videoAnalysisFailure: string | null = videoGeminiKey ? null : 'gemini_key_missing';
  if (videoGeminiKey) {
    try {
      const videoClient = new GeminiClient({
        apiKey: videoGeminiKey,
        model: Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash',
        timeout: 45000,
        maxRetries: 1,
      });
      const videoAnalysis = await videoClient.analyzeYouTubeVideo({
        youtubeUrl: params.youtubeUrl,
        title: params.title,
        description: params.description,
        language: params.language,
      });
      const evidenceSummary = (videoAnalysis.summaryDescription ?? videoAnalysis.transcriptSummary ?? '').trim();
      if (evidenceSummary.length >= 60 && !isProvisionalSummary(evidenceSummary) && videoAnalysis.confidence > 0) {
        const summaryDescription = normalizeSummary(evidenceSummary, fallback.summaryDescription);
        return {
          provider: 'gemini',
          providerModel: videoClient.modelName,
          optimizedTitle: params.title,
          summaryDescription,
          shortSummary: normalizeSummary(videoAnalysis.shortSummary, summaryDescription),
          semanticTags: normalizeEditorialTags(videoAnalysis.semanticTags ?? []).length
            ? normalizeEditorialTags(videoAnalysis.semanticTags ?? []) : fallback.semanticTags,
          suggestedCategoryId: null,
          suggestedCategory: null,
          suggestedPlaylistId: null,
          suggestedPlaylistQuery: null,
          classificationConfidence: videoAnalysis.confidence,
          culturalRelevance: 'Content-based video analysis',
          fallbackReason: null,
        };
      }
      videoAnalysisFailure = 'video_content_unavailable';
      console.warn('[enrich-video] Gemini did not provide a verifiable video-content summary');
    } catch (error) {
      videoAnalysisFailure = `video_gemini_error:${compactErrorMessage(error)}`;
      console.warn('[enrich-video] Gemini video analysis unavailable:', compactErrorMessage(error));
    }
  }

  let openAiFallbackReason: string | null = null;
  let geminiFallbackReason: string | null = null;

  const openAiKey = Deno.env.get('OPENAI_API_KEY') ?? '';
  if (openAiKey) {
    try {
      const openAiClient = new OpenAIClient({
        apiKey: openAiKey,
        model: Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini',
        timeout: 12000,
        maxRetries: 1,
      });

      const openAiResult = await openAiClient.enrichVideo({
        title: params.title,
        description: params.description ?? '',
        language: params.language,
        channelName: params.channelName,
        categories: params.categories,
        playlists: params.playlists,
      });

      const summaryDescription = normalizeSummary(openAiResult.summary_description, fallback.summaryDescription);
      const shortSummary = normalizeSummary(openAiResult.short_summary, summaryDescription);

      return {
        provider: 'openai',
        providerModel: openAiClient.modelName,
        optimizedTitle: hasMeaningfulVideoTitle(openAiResult.optimized_title, params.youtubeId)
          ? normalizeSummary(openAiResult.optimized_title, params.title).slice(0, 120) : params.title,
        summaryDescription,
        shortSummary,
        semanticTags: normalizeEditorialTags(openAiResult.semantic_tags ?? []).length
          ? normalizeEditorialTags(openAiResult.semantic_tags ?? []) : fallback.semanticTags,
        suggestedCategoryId: openAiResult.suggested_category_id,
        suggestedCategory: openAiResult.suggested_category,
        suggestedPlaylistId: openAiResult.suggested_playlist_id,
        suggestedPlaylistQuery: openAiResult.suggested_playlist_query,
        classificationConfidence: openAiResult.classification_confidence,
        culturalRelevance: openAiResult.cultural_relevance || 'Medium',
        fallbackReason: [videoAnalysisFailure, 'metadata_only'].filter(Boolean).join('|'),
      };
    } catch (error) {
      openAiFallbackReason = `openai_error:${compactErrorMessage(error)}`;
      console.warn(`[enrich-video] OpenAI fast-path failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  } else {
    openAiFallbackReason = 'openai_key_missing';
  }

  const geminiKey = Deno.env.get('GEMINI_API_KEY') ?? '';
  if (geminiKey) {
    try {
      const geminiClient = new GeminiClient({
        apiKey: geminiKey,
        model: Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash',
        timeout: 12000,
        maxRetries: 1,
      });

      // Text-only fallback when audiovisual evidence is unavailable.
      const geminiResult = await geminiClient.enrichFromText({
        title: params.title,
        description: params.description,
        language: params.language,
      });

      const summaryDescription = normalizeSummary(geminiResult.summaryDescription, fallback.summaryDescription);
      const shortSummary = normalizeSummary(geminiResult.shortSummary, summaryDescription);

      return {
        provider: 'gemini',
        providerModel: geminiClient.modelName,
        optimizedTitle: params.title,
        summaryDescription,
        shortSummary,
        semanticTags: normalizeEditorialTags(geminiResult.semanticTags ?? []).length
          ? normalizeEditorialTags(geminiResult.semanticTags ?? []) : fallback.semanticTags,
        suggestedCategoryId: null,
        suggestedCategory: null,
        suggestedPlaylistId: null,
        suggestedPlaylistQuery: null,
        classificationConfidence: geminiResult.confidence,
        culturalRelevance: 'Medium',
        fallbackReason: [videoAnalysisFailure, 'metadata_only', 'openai_unavailable'].filter(Boolean).join('|'),
      };
    } catch (error) {
      geminiFallbackReason = `gemini_error:${compactErrorMessage(error)}`;
      console.warn(`[enrich-video] Gemini fallback failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  } else {
    geminiFallbackReason = 'gemini_key_missing';
  }

  return {
    ...fallback,
    fallbackReason: [videoAnalysisFailure, openAiFallbackReason, geminiFallbackReason].filter(Boolean).join('|') || fallback.fallbackReason,
  };
}

async function createOrReusePendingDeepAnalysisJob(params: {
  supabaseServiceRole: ReturnType<typeof createClient>;
  videoId: string;
  submissionId: string | null;
  enrichmentId: string;
  requestId: string;
  provider: FastEnrichmentResult['provider'];
  providerModel: string | null;
  fallbackReason: string | null;
}) {
  const { data: existingActiveJob, error: existingActiveJobError } = await params.supabaseServiceRole
    .from('video_analysis_jobs')
    .select('id, status, provider')
    .eq('video_id', params.videoId)
    .eq('provider', 'v2')
    .in('status', ['pending', 'processing', 'recoverable_error'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingActiveJobError) {
    throw new Error(`Failed to check active deep analysis jobs: ${existingActiveJobError.message}`);
  }

  if (existingActiveJob) {
    return existingActiveJob;
  }

  const { data, error } = await params.supabaseServiceRole
    .from('video_analysis_jobs')
    .insert({
      video_id: params.videoId,
      submission_id: params.submissionId,
      status: 'pending',
      provider: 'v2',
      provider_model: null,
      metadata: {
        source: 'enrich-video',
        requestId: params.requestId,
        enrichmentId: params.enrichmentId,
        fastProvider: params.provider,
        fastProviderModel: params.providerModel,
        fallbackReason: params.fallbackReason,
      },
    })
    .select('id, status, provider')
    .single();

  if (error) {
    if (error.code === '23505') {
      const { data: racedActiveJob, error: racedActiveJobError } = await params.supabaseServiceRole
        .from('video_analysis_jobs')
        .select('id, status, provider')
        .eq('video_id', params.videoId)
        .eq('provider', 'v2')
        .in('status', ['pending', 'processing', 'recoverable_error'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!racedActiveJobError && racedActiveJob) {
        return racedActiveJob;
      }
    }

    throw new Error(`Failed to queue deep analysis job: ${error.message}`);
  }

  return data;
}

serve(async (req) => {
  const requestId = crypto.randomUUID();

  if (req.method === 'OPTIONS') {
    return optionsResponse(req);
  }

  if (req.method !== 'POST') {
    return errorResponse(req, 405, 'METHOD_NOT_ALLOWED', 'Method not allowed', { requestId });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return errorResponse(req, 401, 'UNAUTHORIZED_NO_AUTH_HEADER', 'Missing authorization header', { requestId });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return errorResponse(req, 500, 'MISSING_ENVIRONMENT', 'Missing required Supabase environment variables', { requestId });
  }

  const token = authHeader.replace('Bearer ', '');
  const supabase = createClient(
    supabaseUrl,
    supabaseAnonKey,
    { global: { headers: { Authorization: `Bearer ${token}` } } },
  );

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    return errorResponse(req, 401, 'UNAUTHORIZED_INVALID_TOKEN', 'Invalid or expired authorization token', { requestId });
  }

  let submissionId: string | null = null;
  let submissionBelongsToUser = false;
  let supabaseServiceRole: ReturnType<typeof createClient> | null = null;

  try {
    const requestBody = await req.json().catch(() => {
      throw new HttpError('Request body must be valid JSON', 400, { code: 'INVALID_JSON', recoverable: false });
    });

    const videoId = typeof requestBody?.videoId === 'string' ? requestBody.videoId.trim() : '';
    const youtubeUrl = typeof requestBody?.youtubeUrl === 'string' ? requestBody.youtubeUrl.trim() : '';
    const requestedSubmissionId = typeof requestBody?.submissionId === 'string' ? requestBody.submissionId.trim() : '';
    submissionId = requestedSubmissionId || null;

    if (!videoId || !youtubeUrl || !submissionId) {
      throw new HttpError('videoId, youtubeUrl and submissionId are required', 400, { code: 'INVALID_PAYLOAD', recoverable: false });
    }

    const requestYoutubeId = extractYouTubeId(youtubeUrl);
    if (!requestYoutubeId) {
      throw new HttpError('youtubeUrl must be a valid YouTube video URL', 400, {
        code: 'INVALID_YOUTUBE_URL',
        recoverable: false,
      });
    }

    supabaseServiceRole = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    const rateLimit = await checkEdgeRateLimit(supabaseServiceRole, {
      functionName: 'enrich-video',
      userId: user.id,
      windows: ENRICH_RATE_LIMIT_WINDOWS,
    });

    if (!rateLimit.allowed) {
      return errorResponse(req, 429, 'RATE_LIMITED', 'Too many enrichment requests. Try again later.', {
        requestId,
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      });
    }

    if (submissionId) {
      const { data: submission, error: submissionError } = await supabaseServiceRole
        .from('video_submissions')
        .select('id, user_id, video_id, youtube_id')
        .eq('id', submissionId)
        .single();

      if (submissionError || !submission) {
        if (submissionError) {
          console.error(`[enrich-video] ${requestId} submission lookup failed: ${submissionError.message}`);
        }
        throw new HttpError('Submission not found', 404, {
          code: 'SUBMISSION_NOT_FOUND',
          recoverable: false,
        });
      }

      if (submission.user_id !== user.id) {
        throw new HttpError('Submission does not belong to the authenticated user', 403, {
          code: 'SUBMISSION_FORBIDDEN',
          recoverable: false,
        });
      }

      if (submission.youtube_id && submission.youtube_id !== requestYoutubeId) {
        throw new HttpError('Submission YouTube ID does not match request URL', 400, {
          code: 'YOUTUBE_ID_MISMATCH',
          recoverable: false,
        });
      }

      if (submission.video_id && submission.video_id !== videoId) {
        throw new HttpError('Submission video ID does not match request video', 400, {
          code: 'VIDEO_ID_MISMATCH',
          recoverable: false,
        });
      }

      submissionBelongsToUser = true;
      await updateSubmissionStatus(supabaseServiceRole, submissionId, {
        video_id: videoId,
        status: 'processing',
        error_message: null,
        recoverable: false,
        processing_started_at: new Date().toISOString(),
        completed_at: null,
        metadata: {
          processing: {
            requestId,
            stage: 'legacy_fast_enrichment',
            updatedAt: new Date().toISOString(),
          },
        },
      });
    }

    const { data: video, error: videoError } = await supabaseServiceRole
      .from('videos')
      .select('youtube_id, title, description, channel_name, language, category_id')
      .eq('id', videoId)
      .single();

    if (videoError || !video) {
      if (videoError) {
        console.error(`[enrich-video] ${requestId} video lookup failed: ${videoError.message}`);
      }
      throw new HttpError('Video not found', 404, {
        code: 'VIDEO_NOT_FOUND',
        recoverable: false,
      });
    }

    if (video.youtube_id !== requestYoutubeId) {
      throw new HttpError('Request YouTube URL does not match the stored video', 400, {
        code: 'VIDEO_YOUTUBE_ID_MISMATCH',
        recoverable: false,
      });
    }

    const publicMetadata = await fetchPublicYouTubeMetadata(requestYoutubeId);
    const storedDescriptionIsGeneric = isGenericYouTubeDescription(video.description);
    const storedDescription = storedDescriptionIsGeneric ? null : video.description;
    const enrichedDescription = storedDescription || publicMetadata.description;
    const recoveredTitle = hasMeaningfulVideoTitle(video.title, requestYoutubeId) ? video.title
      : hasMeaningfulVideoTitle(publicMetadata.title, requestYoutubeId) ? publicMetadata.title : null;
    const recoveredChannel = !video.channel_name || video.channel_name.trim().toLowerCase() === 'youtube'
      ? publicMetadata.channelName || video.channel_name : video.channel_name;
    if (!recoveredTitle) {
      throw new HttpError('YouTube title is temporarily unavailable; retry metadata recovery', 503, {
        code: 'VIDEO_METADATA_UNAVAILABLE',
        recoverable: true,
      });
    }
    const inferredLanguage = publicMetadata.language ?? detectLanguage(recoveredTitle, recoveredChannel, enrichedDescription);
    const enrichedLanguage = normalizeLanguage(inferredLanguage);

    const videoPatch: Record<string, unknown> = {};
    if (recoveredTitle !== video.title) videoPatch.title = recoveredTitle;
    if (recoveredChannel && recoveredChannel !== video.channel_name) videoPatch.channel_name = recoveredChannel;
    if (!video.description || storedDescriptionIsGeneric) {
      videoPatch.description = publicMetadata.description ?? null;
    }
    if (publicMetadata.durationSeconds !== null) {
      videoPatch.duration_seconds = publicMetadata.durationSeconds;
    }
    if (!video.language || video.language === 'und' || video.language !== enrichedLanguage) {
      videoPatch.language = enrichedLanguage;
    }

    if (Object.keys(videoPatch).length > 0) {
      const { error: videoMetadataUpdateError } = await supabaseServiceRole
        .from('videos')
        .update(videoPatch)
        .eq('id', videoId);

      if (videoMetadataUpdateError) {
        throw new Error(`Failed to update video public metadata: ${videoMetadataUpdateError.message}`);
      }
    }

    const { data: categoriesData, error: categoriesError } = await supabaseServiceRole
      .from('categories')
      .select('id, name, slug');

    if (categoriesError) {
      throw new Error(`Failed to load categories: ${categoriesError.message}`);
    }

    const categoryRows = (categoriesData ?? []) as LegacyFastCategory[];
    const language = enrichedLanguage;
    const title = recoveredTitle;
    const playlistCandidates = await loadAssociationPlaylists(
      supabaseServiceRole,
      language,
      enrichedDescription ?? title,
    );
    const fastEnrichment = await computeFastEnrichment({
      title,
      videoTitle: recoveredTitle,
      description: enrichedDescription,
      channelName: recoveredChannel,
      youtubeUrl,
      youtubeId: requestYoutubeId,
      language,
      categories: categoryRows,
      playlists: playlistCandidates,
    });
    // A failed provider must not replace previously curated editorial data with a weaker fallback.
    const { data: previous, error: previousError } = await supabaseServiceRole
      .from('ai_enrichments')
      .select('optimized_title, short_summary, summary_description, semantic_tags')
      .eq('video_id', videoId)
      .order('created_at', { ascending: false, nullsFirst: false })
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (previousError) throw new Error(`Failed to load previous enrichment: ${previousError.message}`);
    const usePrevious = fastEnrichment.provider === 'legacy_fast';
    const previousSummary = !isProvisionalSummary(previous?.short_summary) ? previous?.short_summary : null;
    const previousDescription = !isProvisionalSummary(previous?.summary_description) ? previous?.summary_description : null;
    const previousTags = normalizeEditorialTags(previous?.semantic_tags ?? []);
    if (previousSummary && (usePrevious || isProvisionalSummary(fastEnrichment.shortSummary))) {
      fastEnrichment.shortSummary = previousSummary;
    }
    if (previousDescription && (usePrevious || isProvisionalSummary(fastEnrichment.summaryDescription))) {
      fastEnrichment.summaryDescription = previousDescription;
    }
    if (usePrevious && previous?.optimized_title && hasMeaningfulVideoTitle(previous.optimized_title, requestYoutubeId)) {
      fastEnrichment.optimizedTitle = previous.optimized_title;
    }
    const candidateTags = normalizeEditorialTags(fastEnrichment.semanticTags);
    const semanticTags = (usePrevious || !candidateTags.length) && previousTags.length
      ? previousTags : candidateTags;
    const isVideoGrounded = fastEnrichment.culturalRelevance === 'Content-based video analysis';
    const verifiedSuggestion = categoryRows.find(category =>
      category.id === fastEnrichment.suggestedCategoryId &&
      category.slug !== 'educacao' && category.slug !== 'nao-classificados'
    );
    const selectedCategory = verifiedSuggestion ?? pickCategory(categoryRows, {
      currentCategoryId: video.category_id ?? null,
      title: recoveredTitle,
      description: isVideoGrounded ? fastEnrichment.summaryDescription : enrichedDescription,
      channelName: recoveredChannel,
      semanticTags,
    });

    if (selectedCategory && selectedCategory.id !== video.category_id) {
      const { error: categoryUpdateError } = await supabaseServiceRole
        .from('videos')
        .update({ category_id: selectedCategory.id })
        .eq('id', videoId);

      if (categoryUpdateError) {
        throw new Error(`Failed to update video category: ${categoryUpdateError.message}`);
      }
    }

    const { data: enrichment, error: enrichmentError } = await supabaseServiceRole
      .from('ai_enrichments')
      .insert({
        video_id: videoId,
        optimized_title: fastEnrichment.optimizedTitle,
        summary_description: fastEnrichment.summaryDescription,
        semantic_tags: semanticTags,
        suggested_category_id: selectedCategory?.id ?? null,
        language,
        cultural_relevance: fastEnrichment.culturalRelevance,
        short_summary: fastEnrichment.shortSummary,
      })
      .select()
      .single();

    if (enrichmentError) {
      throw new Error(`Failed to save AI enrichment: ${enrichmentError.message}`);
    }

    const playlistAssignment = assignPlaylist({
      playlists: playlistCandidates,
      analysis: {
        categorySlug: selectedCategory?.slug ?? null,
        title: fastEnrichment.optimizedTitle,
        description: enrichedDescription,
        semanticTags,
        summaryDescription: fastEnrichment.summaryDescription,
        shortSummary: fastEnrichment.shortSummary,
        language,
        suggestedPlaylistId: fastEnrichment.suggestedPlaylistId,
        suggestedPlaylistQuery: fastEnrichment.suggestedPlaylistQuery ?? semanticTags.join(' '),
        classificationConfidence: fastEnrichment.classificationConfidence,
      },
    });
    const persistedPlaylistAssignment = await persistPlaylistAssignment({
      supabaseServiceRole,
      assignment: playlistAssignment,
      videoId,
      userId: user.id,
    });

    const analysisJob = await createOrReusePendingDeepAnalysisJob({
      supabaseServiceRole,
      videoId,
      submissionId,
      enrichmentId: enrichment.id,
      requestId,
      provider: fastEnrichment.provider,
      providerModel: fastEnrichment.providerModel,
      fallbackReason: fastEnrichment.fallbackReason,
    });

    if (submissionId) {
      await updateSubmissionStatus(supabaseServiceRole, submissionId, {
        status: 'success',
        error_message: null,
        recoverable: false,
        completed_at: new Date().toISOString(),
        metadata: {
          processing: {
            requestId,
            stage: 'success',
            updatedAt: new Date().toISOString(),
          },
          enrichmentId: enrichment.id,
          detectedLanguage: language,
          analysisJob: {
            id: analysisJob.id,
            status: analysisJob.status,
            provider: analysisJob.provider,
          },
          enrichment: {
            provider: fastEnrichment.provider,
            model: fastEnrichment.providerModel,
            optimizedTitle: fastEnrichment.optimizedTitle,
            summaryDescription: fastEnrichment.summaryDescription,
            shortSummary: fastEnrichment.shortSummary,
            semanticTags,
          },
          assignment: {
            fallbackUsed: playlistAssignment.assignedPlaylistId === null,
            reliability: playlistAssignment.reliability,
            reason: playlistAssignment.assignedPlaylistId
              ? playlistAssignment.reason
              : selectedCategory
                ? `${playlistAssignment.reason} Categoria selecionada automaticamente: ${selectedCategory.name}`
                : playlistAssignment.reason,
            assignedCategoryId: selectedCategory?.id ?? null,
            assignedPlaylistId: playlistAssignment.assignedPlaylistId,
            decisionSource: playlistAssignment.decisionSource,
            provider: fastEnrichment.provider,
            providerConfidence: playlistAssignment.providerConfidence,
            score: playlistAssignment.score,
            algorithmVersion: playlistAssignment.algorithmVersion,
            signals: playlistAssignment.signals,
            topCandidates: playlistAssignment.topCandidates,
            rejectedPlaylistId: playlistAssignment.rejectedPlaylistId,
            rejectedAiPlaylistId: null,
            persisted: persistedPlaylistAssignment
              ? {
                id: persistedPlaylistAssignment.id,
                position: persistedPlaylistAssignment.position,
                created: persistedPlaylistAssignment.created,
              }
              : null,
          },
        },
      });
    }

    return jsonResponse(req, {
      message: 'AI enrichment saved successfully',
      data: enrichment,
      provider: fastEnrichment.provider,
      requestId,
    });
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    const recoverable = error instanceof HttpError ? error.recoverable : true;
    const code = error instanceof HttpError ? error.code : 'PROCESSING_ERROR';
    const internalMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    const message = error instanceof HttpError ? error.message : 'Video enrichment failed';

    if (!(error instanceof HttpError)) {
      console.error(`[enrich-video] ${requestId} failed: ${internalMessage}`);
    }

    if (submissionBelongsToUser) {
      await safeUpdateSubmissionStatus(supabaseServiceRole, submissionId, {
        status: recoverable ? 'recoverable_error' : 'failed',
        error_message: message,
        recoverable,
        completed_at: new Date().toISOString(),
        metadata: {
          processing: {
            requestId,
            stage: 'legacy_fast_enrichment_error',
            updatedAt: new Date().toISOString(),
          },
          error: {
            code,
            message,
            recoverable,
            requestId,
          },
        },
      });
    }

    return errorResponse(req, status, code, message, { recoverable, requestId });
  }
})
