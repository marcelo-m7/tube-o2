import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase/PageHero';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Shield } from 'lucide-react';
import { useRequireAuth } from '@/shared/hooks/useRequireAuth';
import { ChangeEmailForm } from '@/components/account/ChangeEmailForm';
import { ChangePasswordForm } from '@/components/account/ChangePasswordForm';
import { ResendConfirmationEmail } from '@/components/account/ResendConfirmationEmail';
import { DeleteAccount } from '@/components/account/DeleteAccount';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';

export default function AccountSettings() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useRequireAuth();

  if (loading) {
    return (
      <MainLayout>
        <PageHero compact title={t('account.settings.title')} description={t('account.settings.description')} />
        <div role="status" aria-label={t('common.loading')} aria-busy="true" className="container max-w-3xl space-y-4 py-5 sm:py-7">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </MainLayout>
    );
  }

  if (!user) {
    return null; // Redirect handled by useRequireAuth
  }

  return (
    <MainLayout>
      <PageHero compact title={t('account.settings.title')} description={t('account.settings.description')} actions={<Button variant="ghost" onClick={() => navigate('/profile/edit')}><ArrowLeft aria-hidden="true" />{t('header.editProfile')}</Button>} />
      <div className="container min-w-0 max-w-3xl py-5 sm:py-7">
        <div className="min-w-0 space-y-4 [&_input]:min-h-11 [&_input]:text-base [&_button]:min-h-11 [&_button]:whitespace-normal">
            {/* Security Section Header */}
            <div className="flex items-center gap-2 mb-6">
              <Shield className="w-5 h-5 text-muted-foreground" />
              <h2 className="text-lg font-semibold">{t('account.settings.securityTitle')}</h2>
            </div>

            {/* Forms */}
            <div className="space-y-6">
              <ResendConfirmationEmail />
              <ChangeEmailForm />
              <ChangePasswordForm />
            </div>

            {/* Link to Edit Profile */}
            <div className="mt-8 pt-6 border-t">
              <p className="text-muted-foreground mb-3">{t('account.settings.profileLinkDescription')}</p>
              <Button variant="outline" onClick={() => navigate('/profile/edit')}>
                {t('header.editProfile')}
              </Button>
            </div>

            {/* Danger Zone - Account Deletion */}
            <div className="mt-10 rounded-lg border border-destructive/30 bg-card p-4 sm:p-6">
              <Separator className="mb-6" />
              <div className="mb-4">
                <h2 className="text-lg font-semibold text-destructive">{t('account.settings.dangerZone.title')}</h2>
                <p className="text-sm text-muted-foreground">{t('account.settings.dangerZone.description')}</p>
              </div>
              <DeleteAccount />
            </div>
        </div>
      </div>
    </MainLayout>
  );
}