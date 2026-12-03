import { supabase } from '@/shared/api/supabase/supabaseClient';
import type { Json } from '@/integrations/supabase/types';
import { buildRecentLearningPaths, type LearningMembership, type LearningWatch } from './recentLearning';
import { buildTextSearchFilter } from '@/shared/lib/postgrestSearch';
import type {
  Playlist,
  PlaylistCollaborator,
  PlaylistInsert,
  PlaylistProgress,
  PlaylistUpdate,
  PlaylistVideo,
} from './playlist.types';

export interface ListPlaylistsParams {
  authorId?: string;
  isPublic?: boolean;
  searchQuery?: string;
  filter?: 'all' | 'my' | 'collaborating' | 'editable' | 'following';
  userId?: string;
  onlyWithVideos?: boolean;
  onlyCollections?: boolean;
  tvTube?: boolean;
  limit?: number;
}

type PlaylistExhibitionRow = Playlist & {
  author_username?: string | null;
  author_display_name?: string | null;
  author_avatar_url?: string | null;
};

// Keep large editorial audit evidence out of browse responses. Film-level
// evidence is still required for format, director and production-year search.
const TV_CATALOG_METADATA_KEYS = [
  'section', 'series', 'season', 'year', 'format', 'collection_kind',
  'editorial_priority', 'editorial_theme', 'tv_cover_url',
  'official_program_url', 'editorial_people', 'source_evidence_by_video',
] as const;
const TV_CATALOG_COLUMNS = [
  'id', 'name', 'slug', 'description', 'author_id', 'thumbnail_url',
  'course_code', 'unit_code', 'language', 'is_public', 'is_ordered',
  'created_at', 'updated_at', 'video_count', 'total_duration_seconds',
  'author_username', 'author_display_name', 'author_avatar_url',
  'collaborator_count', 'preview_video_id', 'preview_video_title',
  'preview_video_thumbnail_url', 'preview_video_channel_name',
  'activity_at', 'tags', 'review_status', 'classification_confidence',
];
const TV_CATALOG_SELECT = [
  ...TV_CATALOG_COLUMNS,
  ...TV_CATALOG_METADATA_KEYS.map(key => `tv_${key}:metadata->${key}`),
].join(',');
const TV_CATALOG_PAGE_SIZE = 500;

type TvCatalogRow = Omit<PlaylistExhibitionRow, 'metadata'> & {
  metadata?: Json;
} & Partial<Record<`tv_${typeof TV_CATALOG_METADATA_KEYS[number]}`, Json>>;

function toTvCatalogEntity(row: TvCatalogRow): Playlist {
  const { metadata: rawMetadata, ...fields } = row;
  const source = rawMetadata && typeof rawMetadata === 'object' && !Array.isArray(rawMetadata) ? rawMetadata : {};
  const metadata: Record<string, Json> = {};
  const output = { ...fields };
  for (const key of TV_CATALOG_METADATA_KEYS) {
    const alias = `tv_${key}` as const;
    const value = Object.prototype.hasOwnProperty.call(fields, alias) ? fields[alias] : source[key];
    if (value !== undefined && value !== null) metadata[key] = value;
    delete output[alias];
  }
  return toPlaylistEntity({ ...output, metadata });
}

function toPlaylistEntity(row: PlaylistExhibitionRow): Playlist {
  return {
    ...row,
    thumbnail_url: row.thumbnail_url ?? row.preview_video_thumbnail_url ?? null,
    author: {
      id: row.author_id,
      username: row.author_username ?? null,
      display_name: row.author_display_name ?? null,
      avatar_url: row.author_avatar_url ?? null,
    },
  };
}

export async function listPlaylists(params: ListPlaylistsParams = {}) {
  if (params.filter && params.filter !== 'all' && !params.userId) return [] as Playlist[];
  const buildQuery = () => {
    let query = supabase
      .from('v_playlist_exhibition')
      .select(params.tvTube ? TV_CATALOG_SELECT : '*')
      .order('activity_at', { ascending: false, nullsFirst: false });
    if (params.tvTube) query = query.order('id');

    if (params.authorId) {
      query = query.eq('author_id', params.authorId);
    }

    if (params.isPublic !== undefined) {
      query = query.eq('is_public', params.isPublic);
    }

    if (params.tvTube) query = query.eq('metadata->>section', 'tv-tube').eq('is_public', true).eq('is_ordered', false).is('course_code', null).is('unit_code', null);
    if (params.onlyCollections) query = query.eq('is_ordered', false).is('course_code', null).is('unit_code', null);
    const textFilter = buildTextSearchFilter(['name', 'description'], params.searchQuery ?? '');
    if (textFilter) query = query.or(textFilter);

    return query;
  };

  let query = buildQuery();

  const onlyWithVideos = params.onlyWithVideos ?? (!params.filter || params.filter === 'all');
  if (onlyWithVideos) {
    query = query.gt('video_count', 0);
  }

  if (params.filter === 'my' && params.userId) {
    query = query.eq('author_id', params.userId);
  } else if (params.filter === 'collaborating' && params.userId) {
    const { data: collabData, error: collabError } = await supabase
      .from('playlist_collaborators')
      .select('playlist_id')
      .eq('user_id', params.userId);

    if (collabError) throw collabError;
    const collabPlaylistIds = (collabData || []).map((c) => c.playlist_id);
    if (!collabPlaylistIds.length) return [] as Playlist[];
    query = query.in('id', collabPlaylistIds);
  } else if (params.filter === 'following' && params.userId) {
    const { data, error } = await supabase.from('playlist_follows').select('playlist_id').eq('user_id', params.userId);
    if (error) throw error;
    const ids = (data ?? []).map((item) => item.playlist_id);
    if (!ids.length) return [];
    query = query.in('id', ids).eq('is_public', true);
  } else if (params.filter === 'editable' && params.userId) {
    // Get collaborated playlist IDs where role is editor
    const { data: collabData, error: collabError } = await supabase
      .from('playlist_collaborators')
      .select('playlist_id')
      .eq('user_id', params.userId)
      .eq('role', 'editor');

    if (collabError) throw collabError;
    const collabPlaylistIds = (collabData || []).map((c) => c.playlist_id);
    
    // Select where user is author OR user is in collaborated IDs
    query = query.or(`author_id.eq.${params.userId},id.in.(${collabPlaylistIds.length > 0 ? collabPlaylistIds.join(',') : '00000000-0000-0000-0000-000000000000'})`);
  }

  if (params.tvTube && params.limit === undefined) {
    // Preserve full catalog search beyond the REST row cap. Explicit stable
    // ordering also makes equal activity timestamps deterministic.
    const rows = new Map<string, Playlist>();
    for (let offset = 0; ; offset += TV_CATALOG_PAGE_SIZE) {
      const { data, error } = await query.range(offset, offset + TV_CATALOG_PAGE_SIZE - 1);
      if (error) throw error;
      const page = (data ?? []) as unknown as TvCatalogRow[];
      for (const row of page) rows.set(row.id, toTvCatalogEntity(row));
      if (page.length < TV_CATALOG_PAGE_SIZE) return [...rows.values()];
    }
  }

  if (params.limit !== undefined) query = query.limit(params.limit);
  const { data, error } = await query;
  if (error) throw error;

  return params.tvTube
    ? ((data ?? []) as unknown as TvCatalogRow[]).map(toTvCatalogEntity)
    : ((data ?? []) as unknown as PlaylistExhibitionRow[]).map(toPlaylistEntity);
}

export async function getPlaylistById(id: string) {
  const { data, error } = await supabase
    .from('v_playlist_exhibition')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Playlist not found');

  return toPlaylistEntity(data as PlaylistExhibitionRow);
}

export async function createPlaylist(payload: PlaylistInsert) {
  const { data, error } = await supabase.from('playlists').insert(payload).select().single();
  if (error) throw error;
  return data as Playlist;
}

export async function updatePlaylist(payload: PlaylistUpdate & { id: string }, expectedMetadata?: Playlist['metadata']) {
  let query = supabase.from('playlists').update(payload).eq('id', payload.id);
  if (expectedMetadata !== undefined) {
    // Match the edited version so changes to other metadata aren't overwritten.
    query = expectedMetadata === null
      ? query.is('metadata', null)
      : query.eq('metadata', JSON.stringify(expectedMetadata));
  }
  const { data, error } = await query.select().single();

  if (error) throw error;
  return data as Playlist;
}

export async function deletePlaylist(playlistId: string) {
  const { error } = await supabase.from('playlists').delete().eq('id', playlistId);
  if (error) throw error;
}

function playlistVideosQuery() {
  return supabase.from('playlist_videos').select(
    '*, video:videos!playlist_videos_video_id_fkey(id, slug, title, youtube_id, thumbnail_url, channel_name, duration_seconds)',
  );
}

export async function listPlaylistVideos(playlistId: string) {
  const { data, error } = await playlistVideosQuery().eq('playlist_id', playlistId).order('position').order('video_id');
  if (error) throw error;
  return (data ?? []) as PlaylistVideo[];
}

export async function listTvFilmVideos(playlistIds: string[]) {
  const { data, error } = await playlistVideosQuery()
    .in('playlist_id', playlistIds)
    .order('playlist_id')
    .order('position')
    .order('video_id');
  if (error) throw error;
  return (data ?? []) as PlaylistVideo[];
}

export async function addVideoToPlaylist(payload: { playlistId: string; videoId: string; userId?: string | null; notes?: string | null }) {
  // Position is auto-calculated by database trigger - no need for separate query
  const { data, error } = await supabase
    .from('playlist_videos')
    .insert({
      playlist_id: payload.playlistId,
      video_id: payload.videoId,
      added_by: payload.userId ?? null,
      notes: payload.notes ?? null,
    })
    .select()
    .single();

  if (error) throw error;
  return data as PlaylistVideo;
}

export async function addVideoToDefaultEducationPlaylist(videoId: string) {
  const { data, error } = await supabase.rpc('add_video_to_default_education_playlist', {
    p_video_id: videoId,
  });

  if (error) throw error;
  return data;
}

export async function removeVideoFromPlaylist(payload: { playlistId: string; videoId: string }) {
  const { error } = await supabase
    .from('playlist_videos')
    .delete()
    .eq('playlist_id', payload.playlistId)
    .eq('video_id', payload.videoId);

  if (error) throw error;
}

export async function reorderPlaylistVideos(payload: { playlistId: string; orderedVideoIds: string[] }) {
  // Use batch update with upsert for efficient reordering
  const updates = payload.orderedVideoIds.map((videoId, index) => ({
    id: videoId,
    position: index,
  }));

  // Since we can't batch update directly with Supabase client in a single call,
  // use RPC function if available, or batch updates with Promise.all but optimized
  // For now, keep Promise.all but ensure it's done server-side efficiently
  const updatePromises = payload.orderedVideoIds.map((videoId, index) =>
    supabase
      .from('playlist_videos')
      .update({ position: index })
      .match({ playlist_id: payload.playlistId, video_id: videoId }),
  );

  const results = await Promise.all(updatePromises);
  const errors = results.filter((result) => result.error);
  if (errors.length > 0) {
    throw new Error(errors.map((e) => e.error?.message).join(', '));
  }
}

export async function listPlaylistCollaborators(playlistId: string) {
  const { data, error } = await supabase
    .from('playlist_collaborators')
    .select(
      `
      *,
      profile:profiles!playlist_collaborators_user_id_fkey(id, username, display_name, avatar_url)
      `,
    )
    .eq('playlist_id', playlistId);

  if (error) throw error;

  return (data || []) as unknown as PlaylistCollaborator[];
}

export async function addCollaborator(payload: { playlistId: string; userId: string; role?: 'editor' | 'viewer' }) {
  const { data, error } = await supabase
    .from('playlist_collaborators')
    .upsert({
      playlist_id: payload.playlistId,
      user_id: payload.userId,
      role: payload.role ?? 'editor',
    }, {
      onConflict: 'playlist_id,user_id', // Specify the unique constraint to handle conflicts
    })
    .select()
    .single();

  if (error) throw error;
  return data as PlaylistCollaborator;
}

export async function updateCollaboratorRole(payload: { playlistId: string; userId: string; role: 'editor' | 'viewer' }) {
  const { error } = await supabase
    .from('playlist_collaborators')
    .update({ role: payload.role })
    .eq('playlist_id', payload.playlistId)
    .eq('user_id', payload.userId);

  if (error) throw error;
}

export async function removeCollaborator(payload: { playlistId: string; userId: string }) {
  const { error } = await supabase
    .from('playlist_collaborators')
    .delete()
    .eq('playlist_id', payload.playlistId)
    .eq('user_id', payload.userId);

  if (error) throw error;
}

export async function listPlaylistProgress(playlistId: string, userId: string) {
  const { data, error } = await supabase
    .from('playlist_progress')
    .select('*')
    .eq('playlist_id', playlistId)
    .eq('user_id', userId);

  if (error) throw error;
  return data as PlaylistProgress[];
}

export async function markVideoWatched(payload: {
  playlistId: string;
  userId: string;
  videoId: string;
  watched: boolean;
  lastPositionSeconds?: number;
}) {
  const { data, error } = await supabase
    .from('playlist_progress')
    .upsert(
      {
        playlist_id: payload.playlistId,
        user_id: payload.userId,
        video_id: payload.videoId,
        watched: payload.watched,
        watched_at: payload.watched ? new Date().toISOString() : null,
        last_position_seconds: payload.lastPositionSeconds ?? 0,
      },
      {
        onConflict: 'playlist_id,user_id,video_id',
      },
    )
    .select()
    .single();

  if (error) throw error;
  return data as PlaylistProgress;
}

/** Fetch a bounded set of recently studied playlists with batched, complete counts. */
export async function listRecentLearningPaths(userId: string, signal?: AbortSignal, scope: 'learning' | 'tv' = 'learning') {
  let recentQuery = supabase.from('playlist_progress').select('playlist_id,playlist:playlists!playlist_progress_playlist_id_fkey!inner(id)')
    .eq('user_id', userId).eq('watched', true)
    .order('watched_at', { ascending: false, nullsFirst: false }).order('id').limit(200);
  if (scope === 'tv') {
    recentQuery = recentQuery.eq('playlist.metadata->>section', 'tv-tube').eq('playlist.is_public', true).eq('playlist.is_ordered', false).is('playlist.course_code', null).is('playlist.unit_code', null);
  } else {
    recentQuery = recentQuery.or('is_ordered.eq.true,course_code.not.is.null,unit_code.not.is.null', { referencedTable: 'playlist' });
  }
  if (signal) recentQuery = recentQuery.abortSignal(signal);
  const recent = await recentQuery;
  if (recent.error) throw recent.error;
  const ids = [...new Set((recent.data ?? []).map((item) => item.playlist_id))].slice(0, 6);
  if (!ids.length) return [];

  let playlistQuery = supabase.from('v_playlist_exhibition').select('*').in('id', ids);
  if (scope === 'tv') playlistQuery = playlistQuery.eq('metadata->>section', 'tv-tube').eq('is_public', true).eq('is_ordered', false).is('course_code', null).is('unit_code', null);
  if (signal) playlistQuery = playlistQuery.abortSignal(signal);
  const result = await playlistQuery;
  if (result.error) throw result.error;
  const playlists = ((result.data ?? []) as PlaylistExhibitionRow[]).map(toPlaylistEntity);
  const visibleIds = playlists.map((playlist) => playlist.id);
  if (!visibleIds.length) return [];

  const pageSize = 500;
  async function fetchMembership() {
    const rows: LearningMembership[] = [];
    for (let offset = 0; ; offset += pageSize) {
      let query = supabase.from('playlist_videos').select('playlist_id,video_id,video:videos!playlist_videos_video_id_fkey(id)')
        .in('playlist_id', visibleIds).order('playlist_id').order('video_id').range(offset, offset + pageSize - 1);
      if (signal) query = query.abortSignal(signal);
      const { data, error } = await query;
      if (error) throw error;
      rows.push(...(data ?? []));
      if ((data?.length ?? 0) < pageSize) return rows;
    }
  }
  async function fetchWatches() {
    const rows: LearningWatch[] = [];
    for (let offset = 0; ; offset += pageSize) {
      let query = supabase.from('playlist_progress').select('playlist_id,video_id')
        .eq('user_id', userId).eq('watched', true).in('playlist_id', visibleIds)
        .order('playlist_id').order('video_id').range(offset, offset + pageSize - 1);
      if (signal) query = query.abortSignal(signal);
      const { data, error } = await query;
      if (error) throw error;
      rows.push(...(data ?? []));
      if ((data?.length ?? 0) < pageSize) return rows;
    }
  }
  const [members, watches] = await Promise.all([fetchMembership(), fetchWatches()]);
  return buildRecentLearningPaths(ids, playlists, members, watches);
}
