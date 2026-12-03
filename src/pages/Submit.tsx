import { useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/useAuth';
import { useYouTubeMetadata } from '@/features/submit/useYouTubeMetadata';
import { useSubmitVideo } from '@/features/submit/useSubmitVideo';
import { useEditablePlaylists, useAddVideoToPlaylist } from '@/features/playlists';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { notify } from '@/shared/lib/notify';
import { Link as LinkIcon, Loader2, ListVideo, Wand2 } from 'lucide-react';
import { submitVideoSchema, SubmitVideoFormValues } from '@/features/submit/submitVideoSchema';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MainLayout } from '@/components/layout/MainLayout';
import { VideoPreviewCard } from '@/features/submit/components/VideoPreviewCard';
import { PageHero } from '@/components/showcase';
import { useMetaTags } from '@/shared/hooks/useMetaTags';

export default function Submit() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  useMetaTags({
    title: `${t('submit.title')} | Tube O2`,
    description: t('submit.description'),
  });
  
  const { user, loading: authLoading } = useAuth();
  const { data: editablePlaylists, isLoading: playlistsLoading, isError: playlistsError, refetch: refetchPlaylists } = useEditablePlaylists();
  const submittingRef = useRef(false);
  const submitVideoMutation = useSubmitVideo();
  const addVideoToPlaylistMutation = useAddVideoToPlaylist();

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<SubmitVideoFormValues>({
    resolver: zodResolver(submitVideoSchema),
    defaultValues: {
      youtubeUrl: '',
      playlistId: 'none',
    },
  });

  const youtubeUrlField = register('youtubeUrl');

  const youtubeUrl = watch('youtubeUrl');
  const playlistId = watch('playlistId');

  const { metadata, isLoading: metadataLoading, error: metadataError } = useYouTubeMetadata(youtubeUrl);

  useEffect(() => {
    if (!authLoading && !user) {
      try { localStorage.setItem('redirectAfterLogin', '/submit'); } catch { /* Storage is optional. */ }
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    let prefillUrl: unknown = location.state?.prefillVideoUrl;
    try {
      prefillUrl ||= localStorage.getItem('prefillVideoUrl');
      if (prefillUrl) localStorage.removeItem('prefillVideoUrl');
    } catch { /* A shared link can still prefill without storage. */ }
    if (typeof prefillUrl === 'string' && prefillUrl.trim()) {
      setValue('youtubeUrl', prefillUrl);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, setValue, navigate]);

  const busy = isSubmitting || submitVideoMutation.isPending || addVideoToPlaylistMutation.isPending;
  const onSubmit = async (values: SubmitVideoFormValues) => {
    if (!user || submittingRef.current || submitVideoMutation.isPending) return;
    submittingRef.current = true;
    try {
      const result = await submitVideoMutation.mutateAsync({
        userId: user.id,
        youtubeUrl: values.youtubeUrl,
      });

      const submissionId = result.status === 'duplicate' ? result.submission.id : result.submissionId;
      let collectionDeferred = false;
      if (values.playlistId && values.playlistId !== 'none') {
        if (result.status === 'duplicate') {
          collectionDeferred = true;
        } else {
          try {
            await addVideoToPlaylistMutation.mutateAsync({ playlistId: values.playlistId, videoId: result.videoId });
          } catch {
            collectionDeferred = true;
          }
        }
      }

      if (result.status !== 'duplicate') notify.success(t('submit.success.videoQueuedTitle'));
      if (collectionDeferred) {
        navigate(`/submit/status/${submissionId}`, { state: { collectionDeferred: true } });
      } else {
        navigate(`/submit/status/${submissionId}`);
      }
    } catch (err) {
      notify.error(t('submit.error.genericSubmitTitle'), { description: err instanceof Error ? err.message : undefined });
    } finally {
      submittingRef.current = false;
    }
  };

  if (authLoading || !user) {
    return (
      <MainLayout>
        <div role="status" aria-label={t('common.loading')} className="container flex min-h-48 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <PageHero
        eyebrow={t('header.submitVideo')}
        title={t('submit.title')}
        description={t('submit.description')}
        className="mb-5"
      />

      <div className="container max-w-5xl pb-10">

        <form noValidate onSubmit={handleSubmit(onSubmit)} aria-busy={busy} className="grid min-w-0 items-start gap-4 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 space-y-4 rounded-lg border border-border/60 bg-card p-4 sm:p-5 lg:col-start-1">
              <div className="space-y-2">
                <Label htmlFor="youtube-url">{t('submit.form.youtubeUrlLabel')} *</Label>
                <div className="relative">
                  <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="youtube-url"
                    type="url"
                    placeholder={t('submit.form.youtubeUrlPlaceholder')}
                    {...youtubeUrlField}
                    autoFocus
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.repeat) return;
                      event.preventDefault();
                      void handleSubmit(onSubmit)();
                    }}
                    className="h-12 pl-10 pr-10 text-base"
                    inputMode="url"
                    autoComplete="url"
                    disabled={busy}
                    aria-describedby={errors.youtubeUrl ? "youtube-url-error" : "youtube-url-hint"}
                    aria-invalid={errors.youtubeUrl ? "true" : "false"}
                  />
                  {metadataLoading && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
                  )}
                </div>
                {errors.youtubeUrl && <p id="youtube-url-error" role="alert" className="text-sm text-destructive">{t(errors.youtubeUrl.message as string)}</p>}
                <p id="youtube-url-hint" className="text-xs text-muted-foreground">{t("submit.urlHint")}</p>
                {metadataError && !errors.youtubeUrl && <p role="status" className="text-sm text-muted-foreground">{t('submit.previewUnavailable')}</p>}
              </div>

          </div>
          <div className="min-w-0 space-y-3 lg:col-start-2 lg:row-start-1 lg:row-span-2">
            <h2 className="text-lg font-semibold normal-case tracking-normal">{t('submit.previewTitle')}</h2>
            <VideoPreviewCard metadata={metadata} loading={metadataLoading} failed={!!metadataError} />
          </div>
          <div className="min-w-0 space-y-4 rounded-lg border border-border/60 bg-card p-4 sm:p-5 lg:col-start-1">
              <div className="rounded-md border border-border/30 bg-muted/30 p-3 text-sm text-muted-foreground">
                <div className="flex items-start gap-2">
                  <Wand2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0 space-y-1"><p>{t('submit.form.languageAutoDetectionHint')}</p><p>{t("submit.curateAfterProcessing")}</p></div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="playlist">{t("submit.optionalCollection")}</Label>
                <Select value={playlistId} disabled={busy || playlistsLoading || playlistsError} onValueChange={(value) => setValue('playlistId', value)}>
                  <SelectTrigger id="playlist" className="h-12 min-w-0" aria-describedby={playlistsError ? "playlist-error" : undefined}>
                    <div className="flex min-w-0 items-center gap-2">
                      <ListVideo className="w-4 h-4 shrink-0 text-muted-foreground" />
                      <SelectValue />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('common.none')}</SelectItem>
                    {editablePlaylists?.map((pl) => (
                      <SelectItem key={pl.id} value={pl.id}>{pl.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {playlistsError && <p id="playlist-error" role="status" className="text-xs text-muted-foreground">{t("submit.collectionsUnavailable")} <Button type="button" variant="link" className="min-h-11 px-1" onClick={() => void refetchPlaylists()}>{t("common.retry")}</Button></p>}
              </div>

              <Button 
                type="submit" 
                className="min-h-12 w-full rounded-md" 
                size="lg"
                disabled={busy || !user}
              >
                {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                {t(busy ? 'submit.form.submittingButton' : 'submit.form.submitButton')}
              </Button>
          </div>
          <div className="space-y-2 rounded-lg border border-border/30 bg-muted/30 p-4 lg:col-start-2">
            <h3 className="text-sm font-semibold normal-case tracking-normal">{t('submit.tipsTitle')}</h3>
            <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
              <li>{t('submit.tip1')}</li>
              <li>{t('submit.processingTip')}</li>
            </ul>
            <Button type="button" asChild variant="outline" className="min-h-11 w-full"><Link to="/submissions">{t('header.imports')}</Link></Button>
          </div>
        </form>
      </div>
    </MainLayout>
  );
}
