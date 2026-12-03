import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MainLayout } from '@/components/layout/MainLayout';
import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Mail, ArrowLeft, LogIn, CheckCircle } from 'lucide-react';
import { ResendConfirmationEmail } from '@/components/account/ResendConfirmationEmail';
import { useAuth } from '@/features/auth/useAuth';

export default function VerifyEmail() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email')?.trim() || null;
  const { user, loading } = useAuth();
  const matchesEmail = !email || user?.email?.toLowerCase() === email.toLowerCase();
  // A session alone does not establish that the address in this verification link was confirmed.
  const confirmed = !!user?.email_confirmed_at && matchesEmail;
  return (
    <MainLayout>
      <div className="container flex min-w-0 justify-center py-8 sm:py-12">
        <div className="w-full max-w-lg min-w-0">
          {loading ? <CatalogLoading variant="detail" /> : (
            <Card className="min-w-0 rounded-lg border-border/60">
              <CardHeader className="text-center">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  {confirmed ? <CheckCircle className="h-6 w-6 text-foreground" aria-hidden="true" /> : <Mail className="h-6 w-6 text-foreground" aria-hidden="true" />}
                </div>
                <h1 className="break-words text-2xl font-bold normal-case tracking-normal">{t(confirmed ? 'auth.verifyEmail.successTitle' : 'auth.verifyEmail.title')}</h1>
                <CardDescription className="leading-relaxed">{t(confirmed ? 'auth.verifyEmail.successConfirmed' : 'auth.verifyEmail.description')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {confirmed ? <Button asChild className="min-h-12 w-full rounded-md"><Link to="/">{t('auth.verifyEmail.goToApp')}</Link></Button> : <>
                  {user && !matchesEmail && <p role="status" className="rounded-md border border-border/30 p-3 text-sm text-muted-foreground">{t('formExperience.differentAccount')}</p>}
                  <ResendConfirmationEmail email={email} />
                  <div className="flex flex-col gap-2">
                    <Button asChild variant="outline" className="min-h-11 w-full rounded-md"><Link to="/auth"><LogIn className="h-4 w-4" aria-hidden="true" />{t('auth.verifyEmail.goToLogin')}</Link></Button>
                    <Button asChild variant="ghost" className="min-h-11 w-full"><Link to="/"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('common.backToHome')}</Link></Button>
                  </div>
                </>}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
