"use client";

import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/useAuth';
import { useProfileById, useUpdateProfile } from '@/features/profile/queries/useProfile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { notify } from '@/shared/lib/notify';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase/PageHero';
import { CatalogState } from '@/components/showcase/CatalogState';
import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AvatarUpload } from '@/components/profile/AvatarUpload';
import { SocialAccountsManager } from '@/components/profile/SocialAccountsManager';
import { useMetaTags } from '@/shared/hooks/useMetaTags';

const editProfileSchema = z.object({
  display_name: z.string().min(3, 'profile.edit.error.displayNameMinLength').max(50, 'profile.edit.error.displayNameMaxLength'),
  avatar_url: z.string().optional().or(z.literal('')),
  avatar_path: z.string().optional().or(z.literal('')), // New field for storage path
  bio: z.string().max(300, 'profile.edit.error.bioMaxLength').optional().or(z.literal('')),
});

type EditProfileFormValues = z.infer<typeof editProfileSchema>;

export default function EditProfile() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  useMetaTags({
    title: `${t('profile.edit.title')} | Tube O2`,
    description: t('profile.edit.description'),
  });

  const { user, loading: authLoading } = useAuth();
  const { data: profile, isLoading: profileLoading, isError: profileLoadError, refetch: refetchProfile } = useProfileById(user?.id);
  const updateProfileMutation = useUpdateProfile();

  const { register, handleSubmit, watch, setValue, formState: { errors }, reset } = useForm<EditProfileFormValues>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      display_name: '',
      avatar_url: '',
      avatar_path: '', // Initialize new field
      bio: '',
    },
  });

  const displayName = watch('display_name');
  const avatarUrl = watch('avatar_url');
  const bio = watch('bio');

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth', { replace: true });
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (profile) {
      reset({
        display_name: profile.display_name || '',
        avatar_url: profile.avatar_url || '',
        avatar_path: profile.avatar_path || '', // Set initial avatar_path
        bio: profile.bio || '',
      });
    }
  }, [profile, reset]);

  const onSubmit = async (values: EditProfileFormValues) => {
    if (!user || !profile) {
      notify.error(t('profile.edit.error.notLoggedInTitle'), {
        description: t('profile.edit.error.notLoggedInDescription'),
      });
      return;
    }

    try {
      await updateProfileMutation.mutateAsync({
        display_name: values.display_name,
        avatar_url: values.avatar_url || null,
        avatar_path: values.avatar_path || null, // Include avatar_path in update
        bio: values.bio || null,
      });
      navigate(`/profile/${encodeURIComponent(profile.username || '')}`);
    } catch (error) {
      // Error handled by mutation hook's onError
    }
  };

  if (authLoading || profileLoading || !user) {
    return (
      <MainLayout><PageHero compact title={t('profile.edit.title')} description={t('profile.edit.description')} /><div className="container max-w-3xl py-5 sm:py-7"><CatalogLoading variant="collection" /></div></MainLayout>
    );
  }

  if (profileLoadError || !profile) {
    return (
      <MainLayout><PageHero compact title={t('profile.edit.title')} /><div className="container py-5 sm:py-7"><CatalogState kind="error" title={t('profile.edit.loadErrorTitle')} description={t('profile.edit.loadErrorDescription')} action={<Button onClick={() => void refetchProfile()}>{t('common.retry')}</Button>} /></div></MainLayout>
    );
  }

  return (
    <MainLayout>
      <PageHero compact title={t('profile.edit.title')} description={t('profile.edit.description')} actions={<Button type="button" variant="ghost" onClick={() => navigate(`/profile/${encodeURIComponent(profile.username || '')}`)}><ArrowLeft aria-hidden="true" />{t('common.back')}</Button>} />
      <div className="container min-w-0 max-w-3xl py-5 sm:py-7">
          <div className="min-w-0 rounded-lg border border-border/30 bg-card p-4 space-y-6 sm:p-6">
            <form id="edit-profile-form" onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              {/* Avatar Upload */}
              <div className="mb-6">
                <AvatarUpload
                  userId={user.id}
                  currentAvatarUrl={avatarUrl}
                  currentAvatarPath={profile.avatar_path} // Pass current avatar path
                  displayName={displayName}
                  username={profile.username}
                  onUploadComplete={(url, path) => {
                    setValue('avatar_url', url);
                    setValue('avatar_path', path);
                  }}
                />
              </div>

              {/* Display Name */}
              <div className="space-y-2">
                <Label htmlFor="display-name">{t('profile.edit.form.displayNameLabel')} *</Label>
                <Input
                  id="display-name"
                  className="min-h-11 text-base"
                  type="text"
                  placeholder={t('profile.edit.form.displayNamePlaceholder')}
                  {...register('display_name')}
                  aria-invalid={!!errors.display_name}
                  aria-describedby={errors.display_name ? "display-name-error" : undefined}
                />
                {errors.display_name && (
                  <p id="display-name-error" role="alert" className="text-sm text-destructive">{t(errors.display_name.message as string)}</p>
                )}
              </div>

              {/* Bio */}
              <div className="space-y-2">
                <Label htmlFor="bio">{t('profile.edit.form.bioLabel')}</Label>
                <Textarea
                  id="bio"
                  className="text-base"
                  placeholder={t('profile.edit.form.bioPlaceholder')}
                  {...register('bio')}
                  rows={4}
                  maxLength={300}
                  aria-invalid={!!errors.bio}
                  aria-describedby={errors.bio ? "bio-count bio-error" : "bio-count"}
                />
                <p id="bio-count" className="text-xs text-muted-foreground text-right">
                  {bio?.length ?? 0}/300
                </p>
                {errors.bio && (
                  <p id="bio-error" role="alert" className="text-sm text-destructive">{t(errors.bio.message as string)}</p>
                )}
              </div>
            </form>

            {/* Social Accounts Manager - Moved outside the form to prevent nested form submission */}
            {user && (
              <div className="border-t border-border/50 pt-6">
                <SocialAccountsManager userId={user.id} />
              </div>
            )}

            {/* Submit Button - Linked to the form via id */}
            <div className="pt-4">
              <Button
                form="edit-profile-form"
                type="submit"
                className="w-full"
                size="lg"
                disabled={updateProfileMutation.isPending}
              >
                {updateProfileMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {t('profile.edit.form.savingButton')}
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    {t('profile.edit.form.saveButton')}
                  </>
                )}
              </Button>
            </div>
          </div>
      </div>
    </MainLayout>
  );
}