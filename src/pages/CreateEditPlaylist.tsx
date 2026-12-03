import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/useAuth';
import { useCreatePlaylist, usePlaylistById, useUpdatePlaylist } from '@/features/playlists/queries/usePlaylists';
import { useCurrentUserProfile } from '@/features/profile/queries/useProfile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { notify } from '@/shared/lib/notify';
import { ArrowLeft, ListVideo, Loader2, Save, BookOpen, Code, Image, GraduationCap, Lock, Globe } from 'lucide-react';
import { z } from 'zod';
import { useTranslation, Trans } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase';
import { CatalogState } from '@/components/showcase/CatalogState';
import { LazyImage } from '@/shared/components/LazyImage';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { isTvCollection, publicCoverUrl, tvCoverUrl, withTvCoverUrl } from '@/entities/playlist/tvTube';
import { generateSlug } from '@/shared/lib/slug';
import type { Playlist } from '@/entities/playlist/playlist.types';

const playlistSchema = z.object({
  name: z.string().trim().min(3, 'createEditPlaylist.error.nameMinLength').max(100, 'createEditPlaylist.error.nameMaxLength'),
  slug: z.string().min(3, 'createEditPlaylist.error.slugMinLength').max(100, 'createEditPlaylist.error.slugMaxLength').regex(/^[a-z0-9-]+$/, 'createEditPlaylist.error.slugInvalidFormat'),
  description: z.string().max(500, 'createEditPlaylist.error.descriptionMaxLength').optional().or(z.literal('')),
  coverUrl: z.string().trim().refine(value => !value || !!publicCoverUrl(value), 'tvTube.coverUrlInvalid').optional(),
  thumbnail_url: z.string().url('createEditPlaylist.error.invalidThumbnailUrl').optional().or(z.literal('')),
  course_code: z.string().max(50, 'createEditPlaylist.error.courseCodeMaxLength').optional().or(z.literal('')),
  unit_code: z.string().max(50, 'createEditPlaylist.error.unitCodeMaxLength').optional().or(z.literal('')),
  language: z.string().min(2, 'createEditPlaylist.error.languageRequired'),
  is_public: z.boolean(),
  is_ordered: z.boolean(),
});

type PlaylistFormValues = z.infer<typeof playlistSchema>;

export default function CreateEditPlaylist() {
  const { playlistId } = useParams<{ playlistId: string }>();
  return <CollectionStudio key={playlistId ?? 'new'} playlistId={playlistId} />;
}

function CollectionStudio({ playlistId }: { playlistId?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isEditing = !!playlistId;

  const { user, loading: authLoading } = useAuth();
  const { data: currentProfile, isLoading: profileLoading } = useCurrentUserProfile();
  const { data: existingPlaylist, isLoading: playlistLoading, isError: playlistLoadError, refetch: refetchPlaylist } = usePlaylistById(playlistId);
  const createPlaylistMutation = useCreatePlaylist();
  const updatePlaylistMutation = useUpdatePlaylist();
  const canManageStudyPlaylists = currentProfile?.role === 'editor' || currentProfile?.role === 'admin';

  const { register, handleSubmit, watch, setValue, clearErrors, formState: { errors, dirtyFields, isSubmitting }, reset } = useForm<PlaylistFormValues>({
    resolver: zodResolver(playlistSchema),
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      thumbnail_url: '',
      coverUrl: '',
      course_code: '',
      unit_code: '',
      language: 'pt',
      is_public: true,
      is_ordered: false,
    },
  });

  const name = watch('name');
  const description = watch('description');
  const thumbnailUrl = watch('thumbnail_url');
  const coverUrl = watch('coverUrl');
  const initializedId = useRef<string | null>(null);
  const initialMetadata = useRef<Playlist['metadata']>(null);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>();
  const submittingRef = useRef(false);
  const [typeChanged, setTypeChanged] = useState(false);
  const language = watch('language');
  const isPublic = watch('is_public');
  const isOrdered = watch('is_ordered');
  const isTv = !!existingPlaylist && isTvCollection(existingPlaylist);
  const existingPlaylistIsStudy = !!existingPlaylist?.is_ordered || !!existingPlaylist?.course_code || !!existingPlaylist?.unit_code;

  useEffect(() => {
    if (!authLoading && !user) {
      try { localStorage.setItem('redirectAfterLogin', playlistId ? `/playlists/${encodeURIComponent(playlistId)}/edit` : '/playlists/new'); } catch { /* Optional storage. */ }
      navigate('/auth', { replace: true });
    }
  }, [user, authLoading, navigate, playlistId]);

  useEffect(() => {
    if (isEditing && existingPlaylist && existingPlaylist.id === playlistId && initializedId.current !== playlistId) {
      initializedId.current = playlistId;
      initialMetadata.current = existingPlaylist.metadata;
      reset({
        name: existingPlaylist.name,
        slug: existingPlaylist.slug,
        description: existingPlaylist.description || '',
        thumbnail_url: existingPlaylist.thumbnail_url || '',
        coverUrl: tvCoverUrl(existingPlaylist) || '',
        course_code: existingPlaylist.course_code || '',
        unit_code: existingPlaylist.unit_code || '',
        language: existingPlaylist.language,
        is_public: existingPlaylist.is_public,
        is_ordered: existingPlaylist.is_ordered,
      });
    }
  }, [isEditing, existingPlaylist, playlistId, reset]);

  // Existing identifiers must remain stable when renaming a collection.
  useEffect(() => {
    if (!isEditing && !dirtyFields.slug) {
      setValue('slug', name.trim() ? generateSlug(name) : '', { shouldValidate: !!name.trim() });
    }
  }, [isEditing, name, dirtyFields.slug, setValue]);

  const busy = isSubmitting || createPlaylistMutation.isPending || updatePlaylistMutation.isPending;
  const returnPath = isEditing ? `/playlists/${playlistId}` : '/playlists';
  const candidatePreview = (isTv ? publicCoverUrl(coverUrl) : undefined) || publicCoverUrl(thumbnailUrl);
  useEffect(() => {
    const timeout = window.setTimeout(() => setPreviewUrl(candidatePreview), 500);
    return () => window.clearTimeout(timeout);
  }, [candidatePreview]);

  const onSubmit = async (values: PlaylistFormValues) => {
    if (submittingRef.current || createPlaylistMutation.isPending || updatePlaylistMutation.isPending) return;
    if (!user) {
      notify.error(t('createEditPlaylist.error.notLoggedInTitle'), {
        description: t('createEditPlaylist.error.notLoggedInDescription'),
      });
      return;
    }

    if (isEditing && (!existingPlaylist || existingPlaylist.id !== playlistId || initializedId.current !== playlistId || (existingPlaylistIsStudy && !canManageStudyPlaylists))) return;
    if (values.is_ordered && !canManageStudyPlaylists) {
      notify.error(t('createEditPlaylist.error.facodiRoleRequired'));
      return;
    }

    submittingRef.current = true;
    try {
      const isStudyPlaylist = canManageStudyPlaylists && (values.is_ordered || (existingPlaylistIsStudy && !typeChanged));
      const playlistData = {
        name: values.name,
        slug: values.slug,
        description: values.description || null,
        thumbnail_url: values.thumbnail_url || null,
        course_code: isStudyPlaylist ? (values.course_code || null) : null,
        unit_code: isStudyPlaylist ? (values.unit_code || null) : null,
        language: values.language,
        is_public: values.is_public,
        is_ordered: isStudyPlaylist && values.is_ordered,
      };

      if (isEditing) {
        const artworkUpdate = existingPlaylist && isTv && dirtyFields.coverUrl
          ? { metadata: withTvCoverUrl(initialMetadata.current, values.coverUrl ?? ''), expectedMetadata: initialMetadata.current }
          : {};
        await updatePlaylistMutation.mutateAsync({ id: playlistId!, ...playlistData, ...artworkUpdate });
        navigate(`/playlists/${playlistId}`);
      } else {
        const newPlaylist = await createPlaylistMutation.mutateAsync(playlistData);
        navigate(`/playlists/${newPlaylist.id}`);
      }
    } catch {
      // Error handled by mutation hooks' onError
    } finally {
      submittingRef.current = false;
    }
  };

  if (authLoading || playlistLoading || profileLoading || !user) {
    return <MainLayout><div role="status" aria-label={t('common.loading')} className="container flex min-h-48 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" /></div></MainLayout>;
  }

  if (isEditing && (playlistLoadError || !existingPlaylist || existingPlaylist.id !== playlistId)) {
    return <MainLayout><div className="container py-10"><CatalogState kind={playlistLoadError ? 'error' : 'empty'} title={t('createEditPlaylist.loadErrorTitle')} description={t('createEditPlaylist.loadErrorDescription')} action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => void refetchPlaylist()}>{t('common.retry')}</Button><Button asChild variant="outline"><Link to="/playlists">{t('createEditPlaylist.backToPlaylists')}</Link></Button></div>} /></div></MainLayout>;
  }

  if (isEditing && existingPlaylistIsStudy && !canManageStudyPlaylists) {
    return <MainLayout><div className="container py-10"><CatalogState kind="empty" icon={Lock} title={t('createEditPlaylist.facodiRestrictedTitle')} description={t('createEditPlaylist.facodiRestrictedDescription')} action={<Button asChild><Link to={returnPath}>{t('createEditPlaylist.backToPlaylists')}</Link></Button>} /></div></MainLayout>;
  }

  return (
    <MainLayout>
      <PageHero compact className="mb-5" title={t(isEditing ? 'createEditPlaylist.editTitle' : 'createEditPlaylist.createTitle')} description={t(isEditing ? 'createEditPlaylist.editDescription' : 'createEditPlaylist.createDescription')} actions={<Button variant="outline" asChild><Link to={returnPath}><ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />{t('common.back')}</Link></Button>} />
      <div className="container max-w-5xl min-w-0 pb-10">
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <form noValidate onSubmit={handleSubmit(onSubmit)} aria-busy={busy} className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-5">
            <fieldset disabled={busy} className="min-w-0 space-y-5 [&_input]:min-h-11 [&_input]:text-base [&_textarea]:text-base">
              {/* Name */}
              <div className="space-y-2">
                <Label htmlFor="name">{t('createEditPlaylist.form.nameLabel')} *</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder={t('createEditPlaylist.form.namePlaceholder')}
                  {...register('name')}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "playlist-name-error" : undefined}
                />
                {errors.name && (
                  <p id="playlist-name-error" role="alert" className="text-sm text-destructive">{t(errors.name.message as string)}</p>
                )}
              </div>

              {/* Slug */}
              <div className="space-y-2">
                <Label htmlFor="slug">{t('createEditPlaylist.form.slugLabel')} *</Label>
                <Input
                  id="slug"
                  type="text"
                  placeholder={t('createEditPlaylist.form.slugPlaceholder')}
                  {...register('slug')}
                  aria-invalid={!!errors.slug}
                  aria-describedby={errors.slug ? "playlist-slug-error playlist-slug-hint" : "playlist-slug-hint"}
                />
                {errors.slug && (
                  <p id="playlist-slug-error" role="alert" className="text-sm text-destructive">{t(errors.slug.message as string)}</p>
                )}
                <p id="playlist-slug-hint" className="text-xs text-muted-foreground">{t('createEditPlaylist.form.slugHint')}</p>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description">{t('createEditPlaylist.form.descriptionLabel')}</Label>
                <Textarea
                  id="description"
                  placeholder={t('createEditPlaylist.form.descriptionPlaceholder')}
                  {...register('description')}
                  rows={3}
                  maxLength={500}
                  aria-invalid={!!errors.description}
                  aria-describedby={errors.description ? "playlist-description-count playlist-description-error" : "playlist-description-count"}
                />
                <p id="playlist-description-count" className="text-xs text-muted-foreground text-right tabular-nums">
                  {(description ?? '').length}/500
                </p>
                {errors.description && (
                  <p id="playlist-description-error" role="alert" className="text-sm text-destructive">{t(errors.description.message as string)}</p>
                )}
              </div>

              {/* Thumbnail URL */}
              <div className="space-y-2">
                <Label htmlFor="thumbnail-url">{t('createEditPlaylist.form.thumbnailUrlLabel')}</Label>
                <div className="relative">
                  <Image className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="thumbnail-url"
                    type="url"
                    placeholder={t('createEditPlaylist.form.thumbnailUrlPlaceholder')}
                    {...register('thumbnail_url')}
                    className="pl-10"
                    aria-invalid={errors.thumbnail_url ? "true" : "false"}
                  />
                </div>
                {errors.thumbnail_url && (
                  <p role="alert" className="text-sm text-destructive">{t(errors.thumbnail_url.message as string)}</p>
                )}
                <p className="text-xs text-muted-foreground">{t('createEditPlaylist.form.thumbnailUrlHint')}</p>
              </div>

              {isTv && (
                <div className="space-y-2">
                  <Label htmlFor="tv-cover-url">{t('tvTube.coverUrlLabel')}</Label>
                  <Input id="tv-cover-url" type="url" maxLength={2048} {...register('coverUrl')}
                    aria-invalid={!!errors.coverUrl}
                    aria-describedby={errors.coverUrl ? 'tv-cover-url-hint tv-cover-url-error' : 'tv-cover-url-hint'} />
                  <p id="tv-cover-url-hint" className="text-xs text-muted-foreground">{t('tvTube.coverUrlHint')}</p>
                  {errors.coverUrl?.message && <p id="tv-cover-url-error" role="alert" className="text-sm text-destructive">{t(errors.coverUrl.message)}</p>}
                </div>
              )}

              {/* Language */}
              <div className="space-y-2">
                <Label htmlFor="language">{t('createEditPlaylist.form.languageLabel')} *</Label>
                <Select value={language} disabled={busy} onValueChange={(value) => setValue('language', value, {shouldDirty:true})}>
                  <SelectTrigger id="language" className="min-h-11" aria-invalid={!!errors.language}>
                    <SelectValue placeholder={t('createEditPlaylist.form.languagePlaceholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pt">{t('common.language.pt')}</SelectItem>
                    <SelectItem value="en">{t('common.language.en')}</SelectItem>
                    <SelectItem value="es">{t('common.language.es')}</SelectItem>
                    <SelectItem value="fr">{t('common.language.fr')}</SelectItem>
                    <SelectItem value="other">{t('common.language.other')}</SelectItem>
                  </SelectContent>
                </Select>
                {errors.language && (
                  <p role="alert" className="text-sm text-destructive">{t(errors.language.message as string)}</p>
                )}
              </div>

              {/* Playlist Type (is_ordered) */}
              <div className="space-y-2">
                <Label>{t('createEditPlaylist.form.playlistTypeLabel')}</Label>
                <RadioGroup
                  value={isOrdered ? 'ordered' : 'unordered'}
                  disabled={busy || isTv}
                  onValueChange={(value) => {
                    const ordered = value === 'ordered';
                    setTypeChanged(true);
                    setValue('is_ordered', ordered, { shouldDirty: true });
                    if (!ordered) {
                      // Hidden course fields must not block collection validation.
                      setValue('course_code', '', { shouldDirty: true });
                      setValue('unit_code', '', { shouldDirty: true });
                      clearErrors(['course_code', 'unit_code']);
                    }
                  }}
                  aria-label={t("createEditPlaylist.form.playlistTypeLabel")}
                  className="flex flex-col gap-2 rounded-lg border border-border/30 p-3"
                >
                  {/* Collection (unordered) as the first option */}
                  <div className="flex min-h-11 items-center gap-3">
                    <RadioGroupItem value="unordered" id="unordered" />
                    <Label htmlFor="unordered">{t('createEditPlaylist.form.collection')}</Label>
                  </div>
                  <p className="text-xs text-muted-foreground ml-6 -mt-1 mb-2">{t('createEditPlaylist.form.collectionHint')}</p>
                  
                  {canManageStudyPlaylists && (
                    <>
                      {/* Learning Path (ordered) as the second option */}
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="ordered" id="ordered" />
                        <Label htmlFor="ordered">{t('createEditPlaylist.form.learningPath')}</Label>
                      </div>
                      <p className="text-xs text-muted-foreground ml-6 -mt-1">
                        <Trans
                          i18nKey="createEditPlaylist.form.learningPathHint"
                          components={{
                            facodiLink: <a href="https://facodi.pt" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline" />
                          }}
                        />
                      </p>
                    </>
                  )}
                </RadioGroup>
              </div>

              {/* FACODI Fields - Conditionally rendered */}
              {(isOrdered || (existingPlaylistIsStudy && !typeChanged)) && canManageStudyPlaylists && (
                <div className="space-y-4 rounded-lg border border-border/30 p-3 motion-safe:animate-fade-in">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-primary" />
                    {t('createEditPlaylist.form.facodiFieldsTitle')}
                  </h3>
                  <p className="text-sm text-muted-foreground">{t('createEditPlaylist.form.facodiFieldsDescription')}</p>
                  {/* Course Code */}
                  <div className="space-y-2">
                    <Label htmlFor="course-code">{t('createEditPlaylist.form.courseCodeLabel')}</Label>
                    <div className="relative">
                      <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="course-code"
                        type="text"
                        placeholder={t('createEditPlaylist.form.courseCodePlaceholder')}
                        {...register('course_code')}
                        className="pl-10"
                        aria-invalid={errors.course_code ? "true" : "false"}
                      />
                    </div>
                    {errors.course_code && (
                      <p role="alert" className="text-sm text-destructive">{t(errors.course_code.message as string)}</p>
                    )}
                    <p className="text-xs text-muted-foreground">{t('createEditPlaylist.form.courseCodeHint')}</p>
                  </div>

                  {/* Unit Code */}
                  <div className="space-y-2">
                    <Label htmlFor="unit-code">{t('createEditPlaylist.form.unitCodeLabel')}</Label>
                    <div className="relative">
                      <Code className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="unit-code"
                        type="text"
                        placeholder={t('createEditPlaylist.form.unitCodePlaceholder')}
                        {...register('unit_code')}
                        className="pl-10"
                        aria-invalid={errors.unit_code ? "true" : "false"}
                      />
                    </div>
                    {errors.unit_code && (
                      <p role="alert" className="text-sm text-destructive">{t(errors.unit_code.message as string)}</p>
                    )}
                    <p className="text-xs text-muted-foreground">{t('createEditPlaylist.form.unitCodeHint')}</p>
                  </div>
                </div>
              )}

              {/* Is Public Switch */}
              <div className="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-border/30 p-3">
                <Label htmlFor="is-public" className="flex flex-col">
                  <span>{t('createEditPlaylist.form.isPublicLabel')}</span>
                  <span className="text-xs text-muted-foreground">{t('createEditPlaylist.form.isPublicHint')}</span>
                </Label>
                <Switch
                  id="is-public"
                  checked={isPublic}
                  disabled={busy}
                  onCheckedChange={(checked) => setValue('is_public', checked, {shouldDirty:true})}
                />
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                className="min-h-12 w-full rounded-md"
                size="lg"
                disabled={busy}
              >
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {t('createEditPlaylist.form.submittingButton')}
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    {isEditing ? t('createEditPlaylist.form.saveButton') : t('createEditPlaylist.form.createButton')}
                  </>
                )}
              </Button>
            </fieldset>
          </form>
          <aside className="min-w-0 space-y-3 lg:sticky lg:top-20">
            <h2 className="text-lg font-semibold normal-case tracking-normal">{t('collectionStudio.preview')}</h2>
            <div className="overflow-hidden rounded-lg border border-border/60 bg-card">
              <div className="aspect-video bg-muted/50">
                {previewUrl ? <LazyImage src={previewUrl} alt="" fallbackSrc="/placeholder.svg" referrerPolicy="no-referrer" /> : <div className="flex h-full items-center justify-center"><ListVideo className="h-12 w-12 text-muted-foreground/50" aria-hidden="true" /></div>}
              </div>
              <div className="min-w-0 space-y-2 p-4">
                <h3 className="break-words text-base font-semibold normal-case tracking-normal">{name.trim() || t('collectionStudio.untitled')}</h3>
                <p className="line-clamp-4 break-words text-sm text-muted-foreground">{description || t('playlists.noDescription')}</p>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">{isPublic ? <Globe className="h-4 w-4" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}{t(isPublic ? 'collectionStudio.public' : 'collectionStudio.private')}</span>
                  <span>{t('common.language.' + language, {defaultValue: language})}</span>
                </div>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">{t('collectionStudio.previewHint')}</p>
          </aside>
        </div>
      </div>
    </MainLayout>
  );
}
