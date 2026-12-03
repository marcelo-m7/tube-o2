import { supabase } from '@/shared/api/supabase/supabaseClient';
import type {
  Video,
  VideoAssignedPlaylist,
  VideoCategory,
  VideoInsert,
  VideoUpdate,
  VideoWithCategory,
} from './video.types';
import type { AiEnrichment } from '@/entities/ai_enrichment/ai_enrichment.types';
import { extractYouTubeId } from '@/shared/lib/youtube';
import { buildTextSearchFilter } from '@/shared/lib/postgrestSearch';
import { normalizeRelatedTags, rankRelatedVideos, relatedSearchTags } from './relatedVideos';
import type { Json } from '@/integrations/supabase/types';
import { readVideoDuration, durationBounds, type VideoDuration } from './videoDuration';

// Helper to extract the latest enrichment from an array
function getLatestEnrichment(enrichments: AiEnrichment[] | null | undefined): AiEnrichment | null {
  if (!enrichments || enrichments.length === 0) return null;
  // Enrichments should already be sorted by created_at DESC
  return enrichments[0];
}

type VideoWithRelations = Video & {
  category?: VideoCategory | null;
  ai_enrichments?: AiEnrichment[] | null;
  playlist_videos?: Array<{
    playlist?: VideoAssignedPlaylist | null;
  }> | null;
};

type VideoExhibitionRow = Video & {
  category_name?: string | null;
  category_slug?: string | null;
  category_color?: string | null;
  enrichment_optimized_title?: string | null;
  enrichment_short_summary?: string | null;
  enrichment_summary_description?: string | null;
  enrichment_cultural_relevance?: string | null;
  enrichment_semantic_tags?: string[] | null;
  enrichment_language?: string | null;
  transcript_summary?: string | null;
  transcript_language?: string | null;
  transcript_status?: string | null;
};

function mapExhibitionRowToVideoWithCategory(row: VideoExhibitionRow, includeEnrichment = true): VideoWithCategory {
  const category =
    row.category_name && row.category_slug && row.category_color
      ? {
          id: row.category_id ?? '',
          name: row.category_name,
          slug: row.category_slug,
          color: row.category_color,
          icon: 'folder',
          created_at: row.created_at,
        }
      : null;

  const enrichment = includeEnrichment
    ? {
        id: `${row.id}-latest`,
        video_id: row.id,
        optimized_title: row.enrichment_optimized_title ?? null,
        short_summary: row.enrichment_short_summary ?? null,
        summary_description: row.enrichment_summary_description ?? null,
        cultural_relevance: row.enrichment_cultural_relevance ?? null,
        semantic_tags: row.enrichment_semantic_tags ?? null,
        language: row.enrichment_language ?? null,
        suggested_category_id: row.category_id ?? null,
        created_at: row.updated_at,
        reprocessed_at: null,
      }
    : null;

  return {
    ...row,
    category,
    enrichment,
    transcriptSummary: row.transcript_summary ?? null,
    transcriptLanguage: row.transcript_language ?? null,
    transcriptStatus: row.transcript_status ?? null,
  };
}

function isVideoCategory(value: unknown): value is VideoCategory {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.slug === 'string' &&
    typeof candidate.color === 'string'
  );
}

export interface ListVideosParams {
  channelName?: string;
  duration?: VideoDuration;
  featured?: boolean;
  limit?: number;
  offset?: number;
  searchQuery?: string;
  filterMode?: 'all' | 'any';
  categoryIds?: string[];
  categoryId?: string;
  languages?: string[];
  language?: string;
  sortBy?: 'recent' | 'mostViewed' | 'mostFavorited';
  semanticTags?: string[];
  semanticTag?: string;
  submittedBy?: string;
  includeEnrichment?: boolean;
  projection?: 'full' | 'card';
}

export interface SemanticTagStat {
  tag: string;
  video_count: number;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export function getVideoLookupColumn(value: string): 'id' | 'youtube_id' | 'slug' {
  if (UUID_REGEX.test(value)) return 'id';
  if (YOUTUBE_ID_REGEX.test(value)) return 'youtube_id';
  return 'slug';
}

// Preserve all base video fields and the small enrichment fields consumed by cards.
// The full projection remains the default for other clients.
const baseVideoColumns = 'id,slug,youtube_id,title,description,channel_name,thumbnail_url,category_id,language,duration_seconds,view_count,favorites_count,playlist_add_count,is_featured,submitted_by,created_at,updated_at,category_name,category_slug,category_color';
const cardEnrichmentColumns = 'enrichment_optimized_title,enrichment_short_summary,enrichment_semantic_tags,enrichment_cultural_relevance,enrichment_language';
export function videoListProjection(params: Pick<ListVideosParams,'projection'|'includeEnrichment'> = {}) {
  if (params.includeEnrichment === false) return baseVideoColumns;
  return params.projection === 'card' ? baseVideoColumns + ',' + cardEnrichmentColumns : '*';
}

export async function listVideos(params: ListVideosParams = {}, signal?: AbortSignal) {
  const includeEnrichment = params.includeEnrichment !== false; // Default true
  const sortBy = params.sortBy ?? 'recent';
  const filterMode = params.filterMode ?? 'all';
  const limit = params.limit ?? 24;
  const offset = params.offset ?? 0;
  const categoryIds = [
    ...new Set([
      ...(params.categoryIds ?? []).filter(Boolean),
      ...(params.categoryId ? [params.categoryId] : []),
    ]),
  ];
  const normalizedLanguageValues = [
    ...(params.languages ?? []),
    ...(params.language ? [params.language] : []),
  ].flatMap((language) => {
    if (!language) return [];

    // The UI exposes "other", while stored rows use ISO-like "und" for undefined language.
    if (language === 'other') return ['und', 'other'];

    return [language];
  });

  const languages = [
    ...new Set([
      ...normalizedLanguageValues,
    ]),
  ];
  const semanticTags = [
    ...new Set([
      ...(params.semanticTags ?? []).filter(Boolean),
      ...(params.semanticTag ? [params.semanticTag] : []),
    ]),
  ];
  
  // Text and semantic searches still need the enrichment view, even when
  // the response itself omits enrichment fields.
  const useLightCatalog = !includeEnrichment && !params.searchQuery?.trim() && semanticTags.length === 0;
  let query = supabase
    .from(useLightCatalog ? 'v_video_catalog_light' : 'v_video_exhibition')
    .select(videoListProjection(params));

  if (sortBy === 'mostViewed') {
    query = query.order('view_count', { ascending: false, nullsFirst: false });
  } else if (sortBy === 'mostFavorited') {
    query = query.order('favorites_count', { ascending: false, nullsFirst: false });
  } else {
    query = query.order('created_at', { ascending: false });
  }

  if (params.featured) {
    query = query.eq('is_featured', true);
  }

  // Stable ordering for equal timestamps or popularity scores across pages.
  query = query.order('id', { ascending: true }).range(offset, offset + limit - 1);

  const duration = readVideoDuration(params.duration);
  if (duration) {
    const bounds = durationBounds(duration);
    query = query.gt('duration_seconds', bounds.minExclusive);
    if (bounds.maxInclusive !== undefined) query = query.lte('duration_seconds', bounds.maxInclusive);
  }

  const channel = params.channelName?.trim();
  if (channel) query = query.eq('channel_name', channel);

  const search = params.searchQuery?.trim();
  if (search) {
    const youtubeId = extractYouTubeId(search);
    const textFilter = buildTextSearchFilter([
      'title', 'channel_name', 'enrichment_optimized_title',
      'enrichment_short_summary', 'enrichment_summary_description',
    ], search);
    const filters = youtubeId && YOUTUBE_ID_REGEX.test(youtubeId)
      ? [`youtube_id.eq.${youtubeId}`, textFilter]
      : [textFilter];
    query = query.or(filters.join(','));
  }

  if (filterMode === 'any') {
    const orConditions: string[] = [];

    if (categoryIds.length > 0) {
      orConditions.push(`category_id.in.(${categoryIds.join(',')})`);
    }

    if (languages.length > 0) {
      orConditions.push(`language.in.(${languages.join(',')})`);
    }

    if (semanticTags.length > 0) {
      const formattedTags = semanticTags.map((tag) => `"${tag.replace(/"/g, '')}"`).join(',');
      orConditions.push(`enrichment_semantic_tags.ov.{${formattedTags}}`);
    }

    if (orConditions.length > 0) {
      query = query.or(orConditions.join(','));
    }
  } else {
    if (categoryIds.length > 0) {
      query = query.in('category_id', categoryIds);
    }

    if (languages.length > 0) {
      query = query.in('language', languages);
    }

    if (semanticTags.length > 0) {
      query = query.overlaps('enrichment_semantic_tags', semanticTags);
    }
  }

  if (params.submittedBy) {
    query = query.eq('submitted_by', params.submittedBy);
  }

  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;

  if (error) throw error;

  return ((data as unknown as VideoExhibitionRow[] | null) || []).map((row) =>
    mapExhibitionRowToVideoWithCategory(row, includeEnrichment),
  );
}

export async function listVideoSemanticTags(limit = 200) {
  const { data, error } = await supabase.rpc('list_video_semantic_tags', {
    p_limit: limit,
  });

  if (error) throw error;

  return ((data as SemanticTagStat[] | null) || [])
    .filter((entry) => !!entry.tag)
    .map((entry) => ({
      tag: entry.tag,
      video_count: Number(entry.video_count || 0),
    }));
}

export async function getVideoById(id: string) {
  const lookupColumn = getVideoLookupColumn(id);

  const selectVideo = () =>
    supabase
      .from('videos')
      .select(
        `
        *,
          category:categories(id, name, slug, color),
          ai_enrichments!video_id(*),
          playlist_videos!playlist_videos_video_id_fkey(
            playlist:playlists(id, name, slug, is_ordered, course_code, unit_code)
          )
      `,
      )
      .order('created_at', { foreignTable: 'ai_enrichments', ascending: false })
      .order('id', { foreignTable: 'ai_enrichments', ascending: false })
      .limit(1, { foreignTable: 'ai_enrichments' });

  let resolvedLookupColumn = lookupColumn;
  let { data, error } = await selectVideo().eq(lookupColumn, id).maybeSingle();

  if (!error && !data && lookupColumn !== 'slug') {
    const fallback = await selectVideo().eq('slug', id).maybeSingle();
    data = fallback.data;
    error = fallback.error;
    resolvedLookupColumn = 'slug';
  }

  if (error) throw error;
  
    // Process enrichment - extract only the latest one
    if (data) {
      const video = data as VideoWithRelations;
      const { data: exhibitionRow } = await supabase
        .from('v_video_exhibition')
        .select('id, transcript_summary, transcript_language, transcript_status')
        .eq(resolvedLookupColumn, id)
        .maybeSingle();
      const transcriptData = exhibitionRow as Pick<
        VideoExhibitionRow,
        'transcript_summary' | 'transcript_language' | 'transcript_status'
      > | null;
      return {
        ...video,
        enrichment: getLatestEnrichment(video.ai_enrichments),
        assignedPlaylists: (video.playlist_videos ?? [])
          .map((entry) => entry.playlist)
          .filter((playlist): playlist is VideoAssignedPlaylist => !!playlist),
        transcriptSummary: transcriptData?.transcript_summary ?? null,
        transcriptLanguage: transcriptData?.transcript_language ?? null,
        transcriptStatus: transcriptData?.transcript_status ?? null,
        ai_enrichments: undefined,
        playlist_videos: undefined,
      } as unknown as VideoWithCategory;
    }
  
    return data as unknown as VideoWithCategory;
}

export async function listFeaturedVideos(limit = 4, offset = 0) {
  const { data, error } = await supabase.rpc('list_featured_videos', {
    p_limit: limit,
    p_offset: offset,
  });

  if (!error && data) {
    const rpcRows = data;
    const featuredIds = rpcRows.map((row) => row.id);
    if (!featuredIds.length) return [];
    const { data: enrichedRows, error: enrichedError } = await supabase
      .from('v_video_exhibition')
      .select('*')
      .in('id', featuredIds);

    if (!enrichedError && enrichedRows) {
      const enrichedById = new Map(
        (enrichedRows as VideoExhibitionRow[]).map((row) => [row.id, mapExhibitionRowToVideoWithCategory(row)]),
      );
      return featuredIds
        .map((id) => enrichedById.get(id))
        .filter((row): row is VideoWithCategory => !!row);
    }

    return rpcRows.map((row) => {
      let parsedCategory: VideoCategory | null = null;
      if (row.category) {
        if (typeof row.category === 'string') {
          try {
            const parsed = JSON.parse(row.category) as unknown;
            if (isVideoCategory(parsed)) {
              parsedCategory = parsed;
            }
          } catch {
            parsedCategory = null;
          }
        } else if (typeof row.category === 'object') {
          if (isVideoCategory(row.category)) {
            parsedCategory = row.category;
          }
        }
      }
      return {
        ...row,
        slug: row.id,
        category: parsedCategory,
        enrichment: null,
      };
    });
  }

  const { data: fallbackData, error: fallbackError } = await supabase
    .from('v_video_exhibition')
    .select('*')
    .order('view_count', { ascending: false })
    .range(offset, offset + limit - 1)
    .limit(limit);

  if (fallbackError) throw fallbackError;

  return ((fallbackData as VideoExhibitionRow[] | null) || []).map((row) =>
    mapExhibitionRowToVideoWithCategory(row),
  );
}

export async function listRecentVideos(limit = 4) {
  const { data, error } = await supabase
    .from('v_video_exhibition')
    .select(videoListProjection({projection:'card'}))
    .eq('is_featured', false)
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .limit(limit);

  if (error) throw error;

  return ((data as unknown as VideoExhibitionRow[] | null) || []).map((row) =>
    mapExhibitionRowToVideoWithCategory(row),
  );
}

/** Bounded public metadata for the viewer's already-selected favorite videos. */
export async function listVideoTopicTags(videoIds: readonly string[], signal?: AbortSignal): Promise<string[][]> {
  const ids = [...new Set(videoIds)].slice(0, 24);
  if (!ids.length) return [];
  let query = supabase.from('v_video_exhibition').select('id,enrichment_semantic_tags').in('id', ids);
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(row => row.enrichment_semantic_tags ?? []);
}

export async function listRelatedVideos(
  currentVideoId: string,
  categoryId: string | null,
  limit = 4,
  semanticTags: readonly string[] = [],
) {
  const tags = normalizeRelatedTags(semanticTags);
  if (!currentVideoId || (!categoryId && !tags.length) || limit <= 0) return [];
  const candidateLimit = Math.min(Math.max(limit * 5, 20), 100);
  const candidates = () => supabase
    .from('v_video_exhibition')
    .select(videoListProjection({projection:'card'}))
    .neq('id', currentVideoId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .limit(candidateLimit);

  const requests = [];
  if (categoryId) requests.push(candidates().eq('category_id', categoryId));
  if (tags.length) requests.push(candidates().overlaps('enrichment_semantic_tags', relatedSearchTags(tags)));
  const results = await Promise.all(requests);
  const available = results.filter((result) => !result.error);
  if (!available.length) throw results[0].error;

  const rows = available.flatMap((result) => (result.data ?? []) as unknown as VideoExhibitionRow[]);
  return rankRelatedVideos(rows.map((row) => mapExhibitionRowToVideoWithCategory(row)), currentVideoId, categoryId, tags, limit);
}

  export async function listEditableVideos(submittedBy: string) {
    const { data, error } = await supabase
      .from('videos')
      .select(
        `
        *,
          category:categories(id, name, slug, icon, color, created_at),
          ai_enrichments!video_id(*),
          playlist_videos!playlist_videos_video_id_fkey(
            playlist:playlists(id, name, slug, is_ordered, course_code, unit_code)
          )
      `,
      )
      .eq('submitted_by', submittedBy)
      .order('created_at', { ascending: false })
      .order('created_at', { foreignTable: 'ai_enrichments', ascending: false });

    if (error) throw error;

    if (data) {
      const videos = data as VideoWithRelations[];
      return videos.map((video) => ({
        ...video,
        enrichment: getLatestEnrichment(video.ai_enrichments),
        assignedPlaylists: (video.playlist_videos ?? [])
          .map((entry) => entry.playlist)
          .filter((playlist): playlist is VideoAssignedPlaylist => !!playlist),
        ai_enrichments: undefined,
        playlist_videos: undefined,
      })) as unknown as VideoWithCategory[];
    }

    return [] as VideoWithCategory[];
  }

export async function incrementVideoViewCount(videoId: string, sessionId?: string | null) {
  return supabase.rpc('increment_video_view_count', { p_video_id: videoId, p_session_id: sessionId ?? null });
}

export async function markTopVideosAsFeatured(limit = 4) {
  return supabase.rpc('mark_top_videos_as_featured', { p_limit: limit });
}

export async function createVideo(payload: VideoInsert) {
  const { data, error } = await supabase
    .from('videos')
    .insert(payload)
    .select()
    .single();

  if (error) throw error;
  return data as Video;
}

export async function updateVideo(payload: VideoUpdate & { id: string }) {
  const { id, ...updates } = payload;
  const { data, error } = await supabase
    .from('videos')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as Video;
}

export async function updateVideoCategory(videoId: string, categoryId: string | null) {
  const { data, error } = await supabase
    .from('videos')
    .update({ category_id: categoryId })
    .eq('id', videoId)
    .select()
    .single();

  if (error) throw error;
  return data as Video;
}

export interface BulkVideoActionFailure {
  code?: string | null;
  message: string;
  videoId: string;
}

export interface BulkVideoActionResult {
  failedCount: number;
  failures: BulkVideoActionFailure[];
  requested: number;
  succeededVideoIds: string[];
  successCount: number;
}

function toBulkActionError(error: unknown): { code?: string | null; message: string } {
  if (error && typeof error === 'object') {
    const maybeError = error as { code?: string | null; message?: string };
    return {
      code: maybeError.code ?? null,
      message: maybeError.message ?? 'Unknown error',
    };
  }

  return {
    message: 'Unknown error',
  };
}

function buildBulkActionResult(
  videoIds: string[],
  results: Array<PromiseSettledResult<unknown>>,
): BulkVideoActionResult {
  const failures: BulkVideoActionFailure[] = [];
  const succeededVideoIds: string[] = [];

  results.forEach((result, index) => {
    const videoId = videoIds[index];
    if (result.status === 'fulfilled') {
      succeededVideoIds.push(videoId);
      return;
    }

    const normalizedError = toBulkActionError(result.reason);
    failures.push({
      videoId,
      code: normalizedError.code,
      message: normalizedError.message,
    });
  });

  return {
    requested: videoIds.length,
    succeededVideoIds,
    successCount: succeededVideoIds.length,
    failures,
    failedCount: failures.length,
  };
}

export async function bulkUpdateVideoCategory(videoIds: string[], categoryId: string | null): Promise<BulkVideoActionResult> {
  if (videoIds.length === 0) {
    return {
      requested: 0,
      succeededVideoIds: [],
      successCount: 0,
      failures: [],
      failedCount: 0,
    };
  }

  const results = await Promise.allSettled(videoIds.map((videoId) => updateVideoCategory(videoId, categoryId)));
  return buildBulkActionResult(videoIds, results);
}

async function addVideoToPlaylist(playlistId: string, videoId: string) {
  const { error } = await supabase.from('playlist_videos').upsert(
    {
      playlist_id: playlistId,
      video_id: videoId,
    },
    {
      onConflict: 'playlist_id,video_id',
    },
  );

  if (error) throw error;
}

async function removeVideoFromPlaylist(playlistId: string, videoId: string) {
  const { error } = await supabase
    .from('playlist_videos')
    .delete()
    .eq('playlist_id', playlistId)
    .eq('video_id', videoId);

  if (error) throw error;
}

export async function bulkAddVideosToPlaylist(playlistId: string, videoIds: string[]): Promise<BulkVideoActionResult> {
  if (videoIds.length === 0) {
    return {
      requested: 0,
      succeededVideoIds: [],
      successCount: 0,
      failures: [],
      failedCount: 0,
    };
  }

  const results = await Promise.allSettled(videoIds.map((videoId) => addVideoToPlaylist(playlistId, videoId)));
  return buildBulkActionResult(videoIds, results);
}

export async function bulkRemoveVideosFromPlaylist(playlistId: string, videoIds: string[]): Promise<BulkVideoActionResult> {
  if (videoIds.length === 0) {
    return {
      requested: 0,
      succeededVideoIds: [],
      successCount: 0,
      failures: [],
      failedCount: 0,
    };
  }

  const results = await Promise.allSettled(videoIds.map((videoId) => removeVideoFromPlaylist(playlistId, videoId)));
  return buildBulkActionResult(videoIds, results);
}

export async function deleteVideo(videoId: string) {
  const { error } = await supabase.from('videos').delete().eq('id', videoId);
  if (error) throw error;
}

export async function findVideoByYoutubeId(youtubeId: string) {
  const { data, error } = await supabase
    .from('videos')
    .select('id, slug')
    .eq('youtube_id', youtubeId)
    .maybeSingle();

  if (error) throw error;
  return data as { id: string; slug: string } | null;
}

export async function getVideoCount() {
  const { count, error } = await supabase.from('videos').select('*', { count: 'exact', head: true });
  if (error) throw error;
  return count || 0;
}

/** On-demand count of a public category for bounded random sampling. */
export async function countPlayableCategoryVideos(categoryId: string) {
  const { count, error } = await supabase.from('v_video_catalog_light')
    .select('id', { count: 'exact', head: true }).eq('category_id', categoryId);
  if (error) throw error;
  return count ?? 0;
}
