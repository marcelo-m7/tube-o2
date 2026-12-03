import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  ChevronDown,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { CatalogState } from '@/components/showcase/CatalogState';
import { PageHero } from '@/components/showcase';
import { notify } from '@/shared/lib/notify';
import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { videoSubmissionKeys } from '@/entities/video_submission/video_submission.keys';
import {
  getVideoSubmissionMetadata,
  type VideoSubmission,
} from '@/entities/video_submission/video_submission.types';
import { useAuth } from '@/features/auth/useAuth';
import {
  SubmissionMetricCard,
  SubmissionRowCard,
  SubmissionsFilterBar,
  type SubmissionStatusFilter,
  type SubmissionTypeFilter,
} from '@/features/video-submissions/components/SubmissionsCenterParts';
import { isPlaylistImportSubmission, isTerminalSubmissionStatus } from '@/features/video-submissions/submissionStatus';
import {
  startVideoSubmissionProcessing,
  useRecentVideoSubmissions,
  useVideoSubmissions,
} from '@/features/video-submissions/queries/useVideoSubmissions';

type ImportGroup = {
  playlistList: string;
  playlistUrl: string | null;
  submissions: VideoSubmission[];
};

function parseIds(rawIds: string | null) {
  return Array.from(new Set((rawIds ?? '').split(',').map((id) => id.trim()).filter(Boolean)));
}

function parseCount(value: string | null) {
  if (value === null || !/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

async function runWithConcurrencyLimit<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  const queue = [...items];
  const workerCount = Math.max(1, Math.min(limit, queue.length));

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (queue.length > 0) {
        const item = queue.shift();
        if (!item) return;
        await worker(item);
      }
    }),
  );
}

function canStartProcessing(submission: VideoSubmission) {
  return submission.status === 'pending' && !!submission.video_id && !!submission.youtube_url;
}

function canRetrySubmission(submission: VideoSubmission) {
  return !!submission.video_id && !!submission.youtube_url && (submission.status === 'failed' || submission.status === 'recoverable_error');
}

function normalizeTypeFilter(value: string | null): SubmissionTypeFilter {
  if (value === 'playlist' || value === 'single') return value;
  return 'all';
}

function normalizeStatusFilter(value: string | null): SubmissionStatusFilter {
  if (value === 'active' || value === 'done' || value === 'failed') return value;
  return 'all';
}

function matchesStatusFilter(submission: VideoSubmission, statusFilter: SubmissionStatusFilter) {
  if (statusFilter === 'all') return true;
  if (statusFilter === 'active') return submission.status === 'pending' || submission.status === 'processing';
  if (statusFilter === 'done') return submission.status === 'success' || submission.status === 'duplicate';
  return submission.status === 'failed' || submission.status === 'recoverable_error';
}

function matchesTypeFilter(submission: VideoSubmission, typeFilter: SubmissionTypeFilter) {
  if (typeFilter === 'all') return true;
  const isPlaylistImport = isPlaylistImportSubmission(submission);
  if (typeFilter === 'playlist') return isPlaylistImport;
  return !isPlaylistImport;
}

function buildImportGroups(submissions: VideoSubmission[]): ImportGroup[] {
  const groups = new Map<string, ImportGroup>();

  for (const submission of submissions) {
    const metadata = getVideoSubmissionMetadata(submission.metadata);
    const playlistList = metadata.youtube_playlist_list;

    if (!playlistList) {
      continue;
    }

    const existing = groups.get(playlistList);
    if (!existing) {
      groups.set(playlistList, {
        playlistList,
        playlistUrl: metadata.youtube_playlist_url ?? null,
        submissions: [submission],
      });
      continue;
    }

    existing.submissions.push(submission);
    if (!existing.playlistUrl && metadata.youtube_playlist_url) {
      existing.playlistUrl = metadata.youtube_playlist_url;
    }
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      submissions: group.submissions.sort((a, b) => {
        const aTime = new Date(a.created_at ?? 0).getTime();
        const bTime = new Date(b.created_at ?? 0).getTime();
        return bTime - aTime;
      }),
    }))
    .sort((a, b) => {
      const aNewest = a.submissions[0]?.created_at ? new Date(a.submissions[0].created_at).getTime() : 0;
      const bNewest = b.submissions[0]?.created_at ? new Date(b.submissions[0].created_at).getTime() : 0;
      return bNewest - aNewest;
    });
}

export default function Submissions() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const startedIdsRef = useRef(new Set<string>());
  const retryingRef = useRef(new Set<string>());
  const [retryingIds, setRetryingIds] = useState<Record<string, boolean>>({});

  const rawIds = searchParams.get('ids');
  const focusedIds = useMemo(() => parseIds(rawIds), [rawIds]);
  const foundCount = parseCount(searchParams.get('found'));
  const createdCount = parseCount(searchParams.get('created'));
  const existingCount = parseCount(searchParams.get('existing'));
  const typeFilter = normalizeTypeFilter(searchParams.get('type'));
  const statusFilter = normalizeStatusFilter(searchParams.get('status'));

  const {
    data: focusedSubmissions = [],
    isLoading: focusedLoading,
    isError: focusedError,
    isFetching: focusedFetching,
    refetch: refetchFocused,
  } = useVideoSubmissions(focusedIds);

  const {
    data: recentSubmissions = [],
    isLoading: recentLoading,
    isError: recentError,
    isFetching: recentFetching,
    refetch: refetchRecent,
  } = useRecentVideoSubmissions(120, !!user);

  useEffect(() => {
    if (!authLoading && !user) {
      try { localStorage.setItem('redirectAfterLogin', '/submissions'); } catch { /* Optional storage. */ }
      navigate('/auth', {replace:true});
    }
  }, [authLoading, navigate, user]);

  useEffect(() => {
    // Only auto-start explicit ids passed from batch import to avoid background storms.
    if (!user || authLoading || focusedError) return;
    const pendingSubmissions = focusedSubmissions.filter(
      (submission) => submission.user_id === user.id && canStartProcessing(submission) && !startedIdsRef.current.has(submission.id),
    );

    if (pendingSubmissions.length === 0) {
      return;
    }

    let cancelled = false;
    pendingSubmissions.forEach((submission) => startedIdsRef.current.add(submission.id));

    runWithConcurrencyLimit(pendingSubmissions, 1, async (submission) => {
      await startVideoSubmissionProcessing({
        submissionId: submission.id,
        videoId: submission.video_id as string,
        youtubeUrl: submission.youtube_url as string,
      }).catch(() => undefined);

      if (!cancelled) {
        queryClient.invalidateQueries({ queryKey: videoSubmissionKeys.detail(submission.id) });
      }
    }).finally(() => {
      if (!cancelled) {
        queryClient.invalidateQueries({ queryKey: videoSubmissionKeys.list(focusedIds) });
        queryClient.invalidateQueries({ queryKey: videoSubmissionKeys.recentLists() });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [focusedIds, focusedSubmissions, queryClient, user, authLoading, focusedError]);

  const mergedSubmissions = useMemo(() => {
    const byId = new Map<string, VideoSubmission>();

    for (const submission of recentSubmissions) {
      byId.set(submission.id, submission);
    }

    for (const submission of focusedSubmissions) {
      byId.set(submission.id, submission);
    }

    return Array.from(byId.values()).sort((a, b) => {
      const aTime = new Date(a.created_at ?? 0).getTime();
      const bTime = new Date(b.created_at ?? 0).getTime();
      return bTime - aTime;
    });
  }, [focusedSubmissions, recentSubmissions]);

  const filteredSubmissions = useMemo(
    () => mergedSubmissions.filter((submission) => matchesTypeFilter(submission, typeFilter) && matchesStatusFilter(submission, statusFilter)),
    [mergedSubmissions, statusFilter, typeFilter],
  );

  const importGroups = useMemo(() => buildImportGroups(filteredSubmissions), [filteredSubmissions]);

  const totalCount = mergedSubmissions.length;
  const incomplete = recentError || focusedError || focusedSubmissions.length < focusedIds.length;
  const allGroups = useMemo(() => buildImportGroups(mergedSubmissions), [mergedSubmissions]);
  const groupedIds = new Set(importGroups.flatMap(group => group.submissions.map(submission => submission.id)));
  const terminalCount = mergedSubmissions.filter((submission) => isTerminalSubmissionStatus(submission.status)).length;
  const readyCount = mergedSubmissions.filter((submission) => submission.status === 'success' || submission.status === 'duplicate').length;
  const failedCount = mergedSubmissions.filter((submission) => submission.status === 'failed' || submission.status === 'recoverable_error').length;
  const processingCount = mergedSubmissions.filter((submission) => submission.status === 'pending' || submission.status === 'processing').length;
  const progressValue = totalCount > 0 ? Math.round((terminalCount / totalCount) * 100) : 0;

  const focusedTerminalCount = focusedSubmissions.filter((submission) => isTerminalSubmissionStatus(submission.status)).length;
  const focusedProgressValue = focusedIds.length > 0
    ? Math.round((focusedTerminalCount / focusedIds.length) * 100)
    : 0;

  const updateFilter = (key: 'type' | 'status', value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const handleRetry = async (submission: VideoSubmission) => {
    if (!user || submission.user_id !== user.id || !submission.video_id || !submission.youtube_url || retryingRef.current.has(submission.id)) {
      return;
    }

    retryingRef.current.add(submission.id);
    setRetryingIds((previous) => ({ ...previous, [submission.id]: true }));

    try {
      await startVideoSubmissionProcessing({
        submissionId: submission.id,
        videoId: submission.video_id,
        youtubeUrl: submission.youtube_url,
      });
    } catch {
      notify.error(t('importsCenter.retryError'));
    } finally {
      retryingRef.current.delete(submission.id);
      setRetryingIds((previous) => ({ ...previous, [submission.id]: false }));
      if (focusedIds.length) void refetchFocused();
      void refetchRecent();
      queryClient.invalidateQueries({ queryKey: videoSubmissionKeys.detail(submission.id) });
    }
  };

  const isLoading = authLoading || focusedLoading || recentLoading;

  if (isLoading || !user) {
    return (
      <MainLayout>
        <div className="container max-w-6xl py-10 space-y-6">
          <CatalogLoading variant="detail" count={2} />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <PageHero compact className="mb-5" title={t('header.imports')} description={t('importsCenter.description')} actions={<Button onClick={() => navigate('/submit')}><Plus className="mr-2 h-4 w-4" aria-hidden="true" />{t('header.submitVideo')}</Button>} />
      <div className="container max-w-6xl min-w-0 space-y-5 pb-10">
        <div className="flex flex-wrap gap-2 [&_button]:min-h-11 [&_button]:whitespace-normal">
          <Button variant="outline" onClick={() => navigate('/playlists')}>{t('playlists.import.progress.backToPlaylists')}</Button>
          <Button variant="outline" disabled={recentFetching || focusedFetching} onClick={() => { if (focusedIds.length) void refetchFocused(); void refetchRecent(); }}>
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />{t('playlists.import.progress.refresh')}
          </Button>
        </div>
        {(recentError || focusedError) && <CatalogState kind="error" title={t('playlists.import.progress.loadErrorTitle')} description={t('importsCenter.partialData')} action={<Button onClick={() => { if (focusedIds.length) void refetchFocused(); void refetchRecent(); }}>{t('common.retry')}</Button>} />}
        <Card className="rounded-lg border-border/60">
          <CardHeader className="space-y-3">
            <CardTitle className="text-xl normal-case tracking-normal">{t('importsCenter.overview')}</CardTitle>
            <CardDescription>{t('importsCenter.scope')}</CardDescription>
            {!incomplete && totalCount > 0 && <div className="space-y-2">
              <Progress value={progressValue} aria-label={t('importsCenter.finished')} className="h-2.5" />
              <p className="text-sm text-muted-foreground">{t('playlists.import.progress.progressBadge', { done: terminalCount, total: totalCount })} · {t('importsCenter.finished')}</p>
            </div>}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
              <SubmissionMetricCard label={t('playlists.import.progress.metrics.found')} value={incomplete ? null : totalCount} />
              <SubmissionMetricCard label={t('playlists.import.progress.metrics.ready')} value={incomplete ? null : readyCount} />
              <SubmissionMetricCard label={t('playlists.import.progress.filters.types.playlist')} value={incomplete ? null : allGroups.length} />
              <SubmissionMetricCard label={t('playlists.import.progress.metrics.processing')} value={incomplete ? null : processingCount} />
              <SubmissionMetricCard label={t('playlists.import.progress.filters.status.failed')} value={incomplete ? null : failedCount} tone={!incomplete && failedCount > 0 ? 'warning' : 'default'} />
            </div>
          </CardContent>
        </Card>

        <SubmissionsFilterBar
          typeFilter={typeFilter}
          statusFilter={statusFilter}
          onTypeFilterChange={(value) => updateFilter('type', value)}
          onStatusFilterChange={(value) => updateFilter('status', value)}
        />

        {focusedIds.length > 0 && (
          <Card className="rounded-lg border-border/60">
            <CardHeader className="space-y-3">
              <CardTitle>{t('playlists.import.progress.title')}</CardTitle>
              <CardDescription>
                {foundCount !== undefined && createdCount !== undefined && existingCount !== undefined ? t('playlists.import.success.summaryDescription', {
                  found: foundCount, created: createdCount, existing: existingCount, queued: focusedIds.length,
                }) : t('importsCenter.filteredCount', { count: focusedIds.length })}
              </CardDescription>
              {!focusedError && <><Progress value={focusedProgressValue} aria-label={t("importsCenter.finished")} className="h-2" /><p className="text-xs text-muted-foreground">{t("playlists.import.progress.progressBadge",{done:focusedTerminalCount,total:focusedIds.length})}</p>{focusedSubmissions.length < focusedIds.length && <p role="status" className="text-sm text-muted-foreground">{t("importsCenter.waitingRows",{count:focusedIds.length-focusedSubmissions.length})}</p>}</>}
            </CardHeader>
            <CardContent className="space-y-3">
              {focusedSubmissions.map((submission) => (
                <SubmissionRowCard
                  key={submission.id}
                  submission={submission}
                  canRetry={canRetrySubmission(submission)}
                  isRetrying={Boolean(retryingIds[submission.id])}
                  onRetry={() => void handleRetry(submission)}
                />
              ))}
            </CardContent>
          </Card>
        )}

        <Card className="rounded-lg border-border/60">
          <CardHeader>
            <CardTitle>{t('homeExhibition.curation.signals.recent_submissions')}</CardTitle>
            <CardDescription>{t('importsCenter.filteredCount',{count:filteredSubmissions.length})}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {importGroups.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">{t('playlists.import.title')}</h3>
                {importGroups.map((group) => {
                  const groupItems = allGroups.find(item => item.playlistList === group.playlistList)?.submissions ?? group.submissions;
                  const groupDoneCount = groupItems.filter((submission) => isTerminalSubmissionStatus(submission.status)).length;
                  const groupProgress = groupItems.length > 0
                    ? Math.round((groupDoneCount / groupItems.length) * 100)
                    : 0;
                  return (
                    <details key={group.playlistList} className="rounded-lg border border-border/60 p-3 sm:p-4">
                      <summary className="group cursor-pointer list-none rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 break-all text-sm font-medium"><ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />{group.playlistList}</p>
                            <p className="text-xs text-muted-foreground">
                              {t('playlists.import.progress.progressBadge', { done: groupDoneCount, total: groupItems.length })}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{incomplete ? "—" : `${groupProgress}%`}</Badge>
                          </div>
                        </div>
                        {!incomplete && <Progress value={groupProgress} aria-label={t("importsCenter.finished")} className="mt-3 h-2" />}
                      </summary>
                      <div className="mt-3 space-y-3">
                            {group.playlistUrl && /^https:\/\/(www\.)?youtube\.com\/playlist\?/.test(group.playlistUrl) && (
                              <Button size="sm" variant="outline" asChild>
                                <a href={group.playlistUrl} target="_blank" rel="noreferrer">
                                  <ExternalLink className="mr-2 h-3.5 w-3.5" />
                                  YouTube
                                </a>
                              </Button>
                            )}

                        {group.submissions.map((submission) => (
                          <SubmissionRowCard key={submission.id} submission={submission} compact showImportBadge={false} canRetry={canRetrySubmission(submission)} isRetrying={Boolean(retryingIds[submission.id])} onRetry={() => void handleRetry(submission)} />
                        ))}
                      </div>
                    </details>
                  );
                })}
              </div>
            )}

            {!incomplete && filteredSubmissions.length === 0 && (
              totalCount === 0
                ? <CatalogState compact kind="empty" title={t('statesExperience.noSubmissions')} description={t('statesExperience.firstSubmissionHint')} action={<Button onClick={() => navigate('/submit')}>{t('header.submitVideo')}</Button>} />
                : <CatalogState compact kind="filtered" title={t('playlists.import.progress.filters.emptyFilteredTitle')} description={t('playlists.import.progress.filters.emptyFilteredDescription')} action={<Button variant="outline" onClick={() => setSearchParams(previous => { const next = new URLSearchParams(previous); next.delete('type'); next.delete('status'); return next; }, { replace: true })}>{t('common.clear')}</Button>} />
            )}

            <div className="space-y-3">
              {filteredSubmissions.filter(submission => !groupedIds.has(submission.id)).map((submission) => (
                <SubmissionRowCard
                  key={submission.id}
                  submission={submission}
                  showImportBadge={!isPlaylistImportSubmission(submission)}
                  canRetry={canRetrySubmission(submission)}
                  isRetrying={Boolean(retryingIds[submission.id])}
                  onRetry={() => void handleRetry(submission)}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
