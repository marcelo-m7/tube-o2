import { useEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ArrowLeft, CheckCircle2, Clock3, CopyCheck, ListChecks, ListVideo, Loader2, RefreshCw, Sparkles, Tag, Wand2 } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { CatalogState } from '@/components/showcase/CatalogState';
import { useAuth } from '@/features/auth/useAuth';
import { useLatestVideoAnalysisJob } from '@/features/video-analysis/useVideoAnalysisJob';
import { useStartSubmissionProcessing, useVideoSubmission } from '@/features/video-submissions/queries/useVideoSubmissions';
import { getVideoSubmissionMetadata } from '@/entities/video_submission/video_submission.types';
import { getCreatedAutomaticAssignment } from '@/features/submit/collectionSuggestions';
import { SubmissionCollectionPicker } from '@/features/submit/SubmissionCollectionPicker';
import { useVideoById } from '@/features/videos/queries/useVideos';
import { getVideoRoute } from '@/entities/video/video.routes';

const terminalStatuses = new Set(['success', 'failed', 'duplicate', 'recoverable_error']);

function languageLabelKey(language?: string | null) {
  if (!language || language === 'und') {
    return 'submitStatus.language.pending';
  }

  if (['pt', 'en', 'es', 'fr', 'other'].includes(language)) {
    return `common.language.${language}`;
  }

  return null;
}

function localizeSubmissionErrorMessage(
  rawMessage: string | null | undefined,
  t: (key: string, options?: Record<string, unknown>) => string,
) {
  if (!rawMessage) return null;

  const normalized = rawMessage.toLowerCase();

  if (
    normalized.includes('failed to send a request to the edge function')
    || normalized.includes('edge function returned a non-2xx status code')
  ) {
    return t('submitStatus.errorMessages.edgeFunctionUnavailable');
  }

  if (normalized.includes('429') || normalized.includes('too many requests')) {
    const retryAfterMatch = normalized.match(/retry after\s+(\d+)s/);
    const retryAfterSeconds = retryAfterMatch?.[1];

    if (retryAfterSeconds) {
      return `${t('submitStatus.errorMessages.rateLimited')} (${retryAfterSeconds}s)`;
    }

    return t('submitStatus.errorMessages.rateLimited');
  }

  if (normalized.includes('network') || normalized.includes('failed to fetch')) {
    return t('submitStatus.errorMessages.network');
  }

  return rawMessage;
}

export default function SubmitStatus() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const collectionDeferred = location.state?.collectionDeferred === true;
  const { submissionId } = useParams<{ submissionId: string }>();
  const { user, loading: authLoading } = useAuth();
  const { data: submission, isLoading, isError, refetch } = useVideoSubmission(submissionId);
  const startProcessing = useStartSubmissionProcessing();
  const startedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [authLoading, navigate, user]);

  useEffect(() => {
    if (!user || authLoading || isError || !submission || submission.user_id !== user.id || submission.status !== 'pending' || !submission.video_id || !submission.youtube_url) {
      return;
    }

    if (startedRef.current === submission.id || startProcessing.isPending) {
      return;
    }

    startedRef.current = submission.id;
    startProcessing.mutate({
      submissionId: submission.id,
      videoId: submission.video_id,
      youtubeUrl: submission.youtube_url,
    });
  }, [startProcessing, submission, user, authLoading, isError]);

  const metadata = useMemo(
    () => getVideoSubmissionMetadata(submission?.metadata ?? null),
    [submission?.metadata],
  );

  const status = submission?.status;
  const isTerminal = !!status && terminalStatuses.has(status);
  const detectedLanguage = metadata.detectedLanguage;
  const detectedLanguageKey = languageLabelKey(detectedLanguage);
  const videoId = submission?.video_id ?? submission?.duplicate_video_id;
  const { data: linkedVideo } = useVideoById(videoId);
  const { data: analysisJob } = useLatestVideoAnalysisJob({
    videoId: submission?.video_id,
    submissionId: submission?.id,
  });
  const legacyFastCompleted = metadata.enrichment?.provider === 'legacy_fast';
  const analysisJobStatus = analysisJob?.status ?? metadata.analysisJob?.status ?? null;
  const analysisJobProvider = analysisJob?.provider ?? metadata.analysisJob?.provider ?? null;
  const assignedPlaylistId = metadata.assignment?.assignedPlaylistId ?? null;
  const assignedPlaylist = assignedPlaylistId
    ? metadata.assignment?.topCandidates?.find((candidate) => candidate.playlistId === assignedPlaylistId) ?? null
    : null;
  const noAssignedPlaylist = status === 'success' && !!metadata.assignment && !assignedPlaylistId;
  const processingStage = metadata.processing?.stage ?? metadata.error?.stage ?? metadata.clientError?.stage ?? null;
  const requestId = metadata.processing?.requestId ?? metadata.error?.requestId ?? null;
  const submissionErrorMessage = localizeSubmissionErrorMessage(submission?.error_message, t);
  const startErrorMessage = localizeSubmissionErrorMessage(startProcessing.error?.message, t);
  const analysis = metadata.analysis ?? metadata.transcription ?? null;
  const transcript = metadata.transcription;
  const transcriptError = analysis?.errorMessage ?? transcript?.error ?? null;
  const semanticTags = metadata.analysis?.semanticTags ?? metadata.enrichment?.semanticTags ?? [];
  const summaryText = metadata.analysis?.summary
    ?? metadata.enrichment?.summaryDescription
    ?? metadata.enrichment?.shortSummary
    ?? metadata.transcription?.summary
    ?? null;
  const optimizedTitle = metadata.analysis?.optimizedTitle ?? metadata.enrichment?.optimizedTitle ?? null;
  const topCandidates = metadata.assignment?.topCandidates ?? [];
  const rejectedPlaylist = metadata.assignment?.rejectedPlaylistId
    ? topCandidates.find((candidate) => candidate.playlistId === metadata.assignment?.rejectedPlaylistId) ?? null
    : null;
  const suggestedCategoryId = metadata.assignment?.assignedCategoryId ?? metadata.enrichment?.suggestedCategoryId ?? null;
  const assignedCategory = suggestedCategoryId && linkedVideo?.category_id === suggestedCategoryId
    ? linkedVideo?.category?.name
    : metadata.enrichment?.suggestedCategory ?? null;

  const handleRetry = () => {
    if (!user || authLoading || isError || submission?.user_id !== user.id || startProcessing.isPending) return;
    if (!submission?.video_id || !submission.youtube_url) {
      refetch();
      return;
    }

    startedRef.current = submission.id;
    startProcessing.mutate({
      submissionId: submission.id,
      videoId: submission.video_id,
      youtubeUrl: submission.youtube_url,
    });
  };

  if (authLoading || isLoading || !user) {
    return (
      <MainLayout>
        <div className="container max-w-3xl py-10 space-y-6">
          <CatalogLoading variant="detail" />
        </div>
      </MainLayout>
    );
  }

  if (isError || !submission) {
    return (
      <MainLayout>
        <div className="container max-w-3xl py-10">
          <CatalogState kind={isError ? 'error' : 'empty'}
            title={t(isError ? 'statesExperience.submissionLoadError' : 'submitStatus.notFoundTitle')}
            description={t(isError ? 'statesExperience.submissionLoadHint' : 'submitStatus.notFoundDescription')}
            action={<><Button variant="outline" asChild><Link to="/submissions">{t('header.imports')}</Link></Button>{isError && <Button onClick={() => void refetch()}>{t('common.retry')}</Button>}<Button variant="ghost" onClick={() => navigate('/submit')}>{t('submitStatus.backToSubmit')}</Button></>}
          />
        </div>
      </MainLayout>
    );
  }

  const statusIcon = status === 'success'
    ? <CheckCircle2 className="h-8 w-8 text-primary" />
    : status === 'duplicate'
      ? <CopyCheck className="h-8 w-8 text-primary" />
      : status === 'failed' || status === 'recoverable_error'
        ? <AlertCircle className="h-8 w-8 text-destructive" />
        : <Loader2 className="h-8 w-8 animate-spin text-primary" />;

  return (
    <MainLayout>
      <div className="container max-w-3xl py-10">
        <Button variant="ghost" onClick={() => navigate('/submit')} className="mb-6 text-muted-foreground">
          <ArrowLeft className="mr-2 h-4 w-4" />
          {t('submitStatus.backToSubmit')}
        </Button>

        <Card className="min-w-0 rounded-lg border-border/60">
          <CardHeader className="space-y-4">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {statusIcon}
                <div className="min-w-0 break-words">
                  <CardTitle>{t(`submitStatus.states.${status}.title`)}</CardTitle>
                  <CardDescription>{t(`submitStatus.states.${status}.description`)}</CardDescription>
                </div>
              </div>
              <Badge variant={status === "failed" || status === "recoverable_error" ? "destructive" : isTerminal ? "default" : "outline"} className="whitespace-normal">
                {t(`submitStatus.statusLabels.${status}`)}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="min-w-0 space-y-6">
            {collectionDeferred && <Alert><ListVideo className="h-4 w-4" aria-hidden="true" /><AlertTitle>{t("submit.collectionDeferredTitle")}</AlertTitle><AlertDescription>{t("submit.collectionDeferredDescription")}</AlertDescription></Alert>}
            {startProcessing.isError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>{t('submitStatus.startErrorTitle')}</AlertTitle>
                <AlertDescription>{startErrorMessage}</AlertDescription>
              </Alert>
            )}

            {submission.error_message && (
              <Alert variant={submission.recoverable ? 'default' : 'destructive'}>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>{t('submitStatus.processingErrorTitle')}</AlertTitle>
                <AlertDescription>
                  {submissionErrorMessage}
                  {requestId && (
                    <span className="mt-1 block text-xs">
                      {t('submitStatus.requestIdLabel')}: {requestId}
                    </span>
                  )}
                </AlertDescription>
              </Alert>
            )}

            {status === 'success' && analysis?.status === 'failed' && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>{t('submitStatus.transcription.partialTitle')}</AlertTitle>
                <AlertDescription>
                  {t('submitStatus.transcription.partialDescription')}
                  {transcriptError && (
                    <span className="mt-1 block text-xs">{transcriptError}</span>
                  )}
                </AlertDescription>
              </Alert>
            )}

            {status === 'success' && legacyFastCompleted && (
              <Alert>
                <CheckCircle2 className="h-4 w-4" />
                <AlertTitle>{t('submitStatus.curation.fastTitle')}</AlertTitle>
                <AlertDescription>{t('submitStatus.curation.fastDescription')}</AlertDescription>
              </Alert>
            )}

            {analysisJobStatus && (
              <Alert>
                <Clock3 className="h-4 w-4" />
                <AlertTitle>
                  {t(`submitStatus.deepAnalysis.states.${analysisJobStatus}.title`, {
                    defaultValue: t('submitStatus.deepAnalysis.title'),
                  })}
                </AlertTitle>
                <AlertDescription>
                  {t(`submitStatus.deepAnalysis.states.${analysisJobStatus}.description`, {
                    provider: analysisJobProvider ?? 'v2',
                    defaultValue: t('submitStatus.deepAnalysis.description', { provider: analysisJobProvider ?? 'v2' }),
                  })}
                </AlertDescription>
              </Alert>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-border p-4">
                <p className="text-xs font-medium uppercase text-muted-foreground">{t('submitStatus.youtubeIdLabel')}</p>
                <p className="mt-1 break-all text-sm">{submission.youtube_id}</p>
              </div>
              <div className="rounded-md border border-border p-4">
                <p className="text-xs font-medium uppercase text-muted-foreground">{t('submitStatus.language.label')}</p>
                <p className="mt-1 text-sm">
                  {detectedLanguageKey ? t(detectedLanguageKey) : detectedLanguage}
                </p>
              </div>
              {assignedCategory && (
                <div className="rounded-md border border-border p-4">
                  <p className="text-xs font-medium uppercase text-muted-foreground">{t('submitStatus.category.label', { defaultValue: 'Categoria' })}</p>
                  <p className="mt-1 text-sm">{assignedCategory}</p>
                </div>
              )}
              {processingStage && (
                <div className="rounded-md border border-border p-4">
                  <p className="text-xs font-medium uppercase text-muted-foreground">{t('submitStatus.stage.label')}</p>
                  <p className="mt-1 text-sm">
                    {t(`submitStatus.stage.values.${processingStage}`, { defaultValue: processingStage })}
                  </p>
                </div>
              )}
              {(summaryText || semanticTags.length > 0 || optimizedTitle) && (
                <div className="rounded-md border border-border bg-muted/20 p-4 sm:col-span-2">
                  <div className="flex items-start gap-3">
                    <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium uppercase text-muted-foreground">{t('submitStatus.analysis.label')}</p>
                      {optimizedTitle && (
                        <p className="mt-1 text-sm font-medium">{optimizedTitle}</p>
                      )}
                      {summaryText && (
                        <p className="mt-2 text-sm text-muted-foreground">{summaryText}</p>
                      )}
                    </div>
                  </div>
                  {semanticTags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {semanticTags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="gap-1">
                          <Tag className="h-3 w-3" />
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {assignedPlaylist && (
                <div className="rounded-md border border-border p-4 sm:col-span-2">
                  <div className="flex items-start gap-3">
                    <ListVideo className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <div>
                      <p className="text-xs font-medium uppercase text-muted-foreground">
                        {t('submitStatus.assignment.label')}
                      </p>
                      <p className="mt-1 text-sm font-medium">{assignedPlaylist.name}</p>
                      {metadata.assignment?.reason && (
                        <p className="mt-1 text-xs text-muted-foreground">{metadata.assignment.reason}</p>
                      )}
                      {metadata.assignment?.decisionSource && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {t('submitStatus.assignment.decisionSource')}: {metadata.assignment.decisionSource}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {noAssignedPlaylist && (
                <div className="rounded-md border border-border p-4 sm:col-span-2">
                  <div className="flex items-start gap-3">
                    <ListVideo className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                    <div>
                      <p className="text-xs font-medium uppercase text-muted-foreground">
                        {t('submitStatus.assignment.noneLabel')}
                      </p>
                      <p className="mt-1 text-sm font-medium">{t('submitStatus.assignment.noneTitle')}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {metadata.assignment?.reason || t('submitStatus.assignment.noneDescription')}
                      </p>
                      {metadata.assignment?.providerError && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {t('submitStatus.assignment.providerError')}: {metadata.assignment.providerError}
                        </p>
                      )}
                      {rejectedPlaylist && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {t('submitStatus.assignment.rejectedLabel')}: {rejectedPlaylist.name}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {topCandidates.length > 0 && (
                <div className="rounded-md border border-border p-4 sm:col-span-2">
                  <div className="mb-3 flex items-center gap-2">
                    <ListChecks className="h-4 w-4 text-primary" />
                    <p className="text-xs font-medium uppercase text-muted-foreground">
                      {t('submitStatus.assignment.candidatesLabel')}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {topCandidates.slice(0, 3).map((candidate) => (
                      <div key={candidate.playlistId} className="flex flex-col gap-2 rounded-md bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{candidate.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {t('submitStatus.assignment.scoreLabel')}: {candidate.score ?? 0}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {candidate.isAiSuggested || candidate.aiSuggested ? (
                            <Badge variant="secondary">{t('submitStatus.assignment.openaiSuggested')}</Badge>
                          ) : null}
                          {candidate.compatible ? (
                            <Badge variant="outline">{t('submitStatus.assignment.compatible')}</Badge>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {!isTerminal && (
              <div className="rounded-md border border-border bg-muted/30 p-4">
                <div className="flex items-start gap-3">
                  <Wand2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-medium">{t('submitStatus.processingTitle')}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{t('submitStatus.processingDescription')}</p>
                  </div>
                </div>
              </div>
            )}

            {videoId && linkedVideo && user && (status === 'success' || status === 'duplicate') && (
              <SubmissionCollectionPicker key={videoId} video={linkedVideo} userId={user.id} candidateIds={topCandidates.map((candidate) => candidate.playlistId)} automaticAssignment={status === 'success' && submission.user_id === user.id ? getCreatedAutomaticAssignment(metadata.assignment) : undefined} />
            )}
            <div className="flex flex-col gap-3 sm:flex-row">
              {videoId && (status === 'success' || status === 'duplicate') && (
                <Button asChild>
                  <Link to={linkedVideo ? getVideoRoute(linkedVideo) : `/videos/${videoId}`}>{t('submitStatus.viewVideo')}</Link>
                </Button>
              )}
              {(status === 'recoverable_error' || startProcessing.isError) && (
                <Button onClick={handleRetry} disabled={startProcessing.isPending}>
                  {startProcessing.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-2 h-4 w-4" />
                  )}
                  {t('submitStatus.retry')}
                </Button>
              )}
              <Button variant="outline" asChild>
                <Link to="/videos">{t('submitStatus.exploreVideos')}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
