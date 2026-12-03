import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Mail, Loader2, AlertCircle } from 'lucide-react';
import { notify } from '@/shared/lib/notify';
import { resendConfirmationEmail } from '@/features/auth/auth.api';
import { useAuth } from '@/features/auth/useAuth';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface ResendConfirmationEmailProps {
  email?: string | null;
}

export const ResendConfirmationEmail: React.FC<ResendConfirmationEmailProps> = ({ email }) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastSent, setLastSent] = useState<Date | null>(null);
  const [cooldown, setCooldown] = useState(false);
  const sendLock = useRef(false);
  const targetEmail = (email || user?.email)?.trim();
  const alreadyConfirmed = !!user?.email_confirmed_at && !!targetEmail && user.email?.toLowerCase() === targetEmail.toLowerCase();
  const canResend = !cooldown;

  useEffect(() => {
    if (!lastSent || !cooldown) return;
    const timer = window.setTimeout(() => setCooldown(false), Math.max(0, lastSent.getTime() + 60000 - Date.now()));
    return () => window.clearTimeout(timer);
  }, [lastSent, cooldown]);

  const handleResend = async () => {
    if (sendLock.current || alreadyConfirmed) return;
    if (!targetEmail) {
      notify.error(t('account.settings.resendEmail.error.noEmail'));
      return;
    }

    if (!canResend) {
      notify.error(t('account.settings.resendEmail.error.cooldown'));
      return;
    }

    sendLock.current = true;
    setIsSubmitting(true);

    try {
      const { error } = await resendConfirmationEmail(targetEmail);

      if (error) {
        notify.error(t('account.settings.resendEmail.error.failed'));
        return;
      }

      setLastSent(new Date());
      setCooldown(true);
      notify.success(t('account.settings.resendEmail.success.sent'), {
        description: t('account.settings.resendEmail.success.checkInbox'),
      });
    } catch {
      notify.error(t('auth.error.genericAuthError'));
    } finally {
      sendLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="min-w-0 rounded-lg border-border/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 break-words text-base normal-case tracking-normal">
          <Mail className="h-5 w-5 shrink-0" aria-hidden="true" />
          {t('account.settings.resendEmail.title')}
        </CardTitle>
        <CardDescription>
          {t('account.settings.resendEmail.description')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {t(alreadyConfirmed ? 'account.settings.resendEmail.alreadyConfirmed' : 'account.settings.resendEmail.notConfirmedWarning')}
          </AlertDescription>
        </Alert>

        <div className="flex flex-col items-center space-y-4">
          <div className="text-center text-sm text-muted-foreground space-y-1">
            {targetEmail && (
              <p>
                {t('account.settings.resendEmail.emailLabel')}: <span className="break-all font-medium text-foreground">{targetEmail}</span>
              </p>
            )}
            {lastSent && (
              <p className="mt-1 text-xs">
                {t('account.settings.resendEmail.lastSent')}: {lastSent.toLocaleTimeString()}
              </p>
            )}
          </div>
          
          <Button
            onClick={handleResend}
            disabled={isSubmitting || !canResend || !targetEmail || alreadyConfirmed}
            variant="default"
            className="min-h-11 w-full rounded-md whitespace-normal sm:w-auto"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 motion-safe:animate-spin" />
                {t('auth.submittingButton')}
              </>
            ) : (
              <>
                <Mail className="w-4 h-4 mr-2" />
                {t('account.settings.resendEmail.button')}
              </>
            )}
          </Button>
        </div>

        {!canResend && (
          <p role="status" className="text-xs text-muted-foreground text-center">
            {t('account.settings.resendEmail.cooldownMessage')}
          </p>
        )}
      </CardContent>
    </Card>
  );
};