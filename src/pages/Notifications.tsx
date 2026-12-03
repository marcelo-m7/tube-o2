import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, Loader2 } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase/PageHero';
import { CatalogState } from '@/components/showcase/CatalogState';
import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/features/auth/useAuth';
import {
  useMarkAllNotificationsAsRead,
  useMarkNotificationAsRead,
  useNotifications,
} from '@/features/notifications';
import { useMetaTags } from '@/shared/hooks/useMetaTags';
import { useTranslation } from 'react-i18next';

const PAGE_LIMIT = 100;

const GENERIC_NOTIFICATION_MESSAGES = new Set([
  'someone started following you.',
  'you have a new message.',
  'new message',
]);

function getNotificationCopy(
  notification: { type: string; title: string; message: string | null },
  t: (key: string, options?: Record<string, unknown>) => string,
) {
  const typeKey = `notifications.types.${notification.type}`;
  const localizedTitle = t(`${typeKey}.title`, { defaultValue: notification.title });
  const normalizedMessage = (notification.message ?? '').trim().toLowerCase();

  if (notification.type === 'playlist_new_video') return { title: t('communityCollections.newVideos'), message: t('communityCollections.newVideosMessage') };

  if (notification.type === 'new_follower') {
    return {
      title: localizedTitle,
      message: t(`${typeKey}.message`, {
        defaultValue: notification.message || t('notifications.defaultMessage'),
      }),
    };
  }

  if (notification.type === 'new_message' || notification.type === 'direct_message') {
    if (notification.message && !GENERIC_NOTIFICATION_MESSAGES.has(normalizedMessage)) {
      return { title: localizedTitle, message: notification.message };
    }

    return {
      title: localizedTitle,
      message: t(`${typeKey}.message`, {
        defaultValue: notification.message || t('notifications.defaultMessage'),
      }),
    };
  }

  return {
    title: localizedTitle,
    message: notification.message,
  };
}

const Notifications = () => {
  const { t } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useMetaTags({
    title: `${t('notifications.title')} | Tube O2`,
    description: t('notifications.description'),
  });

  const { data: notifications = [], isLoading, isError, refetch } = useNotifications(PAGE_LIMIT);
  const markNotificationAsRead = useMarkNotificationAsRead();
  const markAllAsRead = useMarkAllNotificationsAsRead();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth', { replace: true });
    }
  }, [authLoading, navigate, user]);

  if (authLoading || isLoading) {
    return (
      <MainLayout>
        <PageHero compact title={t('notifications.title')} description={t('notifications.description')} className="border-b border-border/15" />
        <div className="container py-5 sm:py-7"><CatalogLoading variant="list" /></div>
      </MainLayout>
    );
  }

  const unreadCount = notifications.filter((item) => !item.isRead).length;

  return (
    <MainLayout>
      <PageHero compact title={t('notifications.title')} description={t('notifications.description')} className="border-b border-border/15"
        actions={<Button
            variant="outline"
            onClick={() => markAllAsRead.mutate({ limit: PAGE_LIMIT })}
            disabled={unreadCount === 0 || markAllAsRead.isPending}
          >
            {markAllAsRead.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCheck className="w-4 h-4 mr-2" />}
            {t('notifications.markAllAsRead')}
          </Button>}
      />
      <div className="container min-w-0 max-w-4xl space-y-4 py-5 sm:py-7">
        {isError && <CatalogState kind="error" title={t('notifications.loadError')} action={<Button onClick={() => void refetch()}>{t('common.retry')}</Button>} />}
        {(!isError || notifications.length > 0) && <Card className="overflow-hidden rounded-lg border-border/30">
          <CardHeader>
            <CardTitle>{t('notifications.inbox')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="p-0">
            {notifications.length === 0 ? (
              <CatalogState kind="empty" icon={Bell} title={t('notifications.empty')} />
            ) : (
              <div className="divide-y divide-border">
                {notifications.map((notification) => (
                  <div key={notification.id} className={`border-l-4 p-3 sm:p-4 ${notification.isRead ? 'border-transparent bg-background' : 'border-primary bg-primary/5'}`}>
                    {(() => {
                      const copy = getNotificationCopy(notification, t);

                      return (
                    <div className="flex flex-wrap items-start gap-3 sm:flex-nowrap">
                      <Avatar className="h-10 w-10 shrink-0">
                        <AvatarImage src={notification.actorAvatarUrl || undefined} alt={notification.actorDisplayName || notification.actorUsername || 'User'} />
                        <AvatarFallback>
                          {(notification.actorDisplayName || notification.actorUsername || '?').slice(0, 1).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] break-words sm:basis-auto">
                        <p className="font-medium">{copy.title}</p>
                        {copy.message && <p className="text-sm text-muted-foreground mt-1">{copy.message}</p>}
                        {notification.entityType === 'playlist' && notification.entityId && notification.type === 'playlist_new_video' && (
                          <Link className="inline-block mt-2 text-sm font-semibold underline" to={`/playlists/${notification.entityId}`}>{t('communityCollections.openCollection')}</Link>
                        )}
                        {notification.actorUsername && (
                          <p className="text-xs text-muted-foreground mt-1">
                            @{notification.actorUsername}
                          </p>
                        )}
                      </div>
                      {!notification.isRead && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="ml-auto min-h-11 shrink-0 whitespace-normal sm:ml-0"
                          onClick={() => markNotificationAsRead.mutate({ notificationId: notification.id, limit: PAGE_LIMIT })}
                          disabled={markNotificationAsRead.isPending}
                        >
                          <Check className="w-4 h-4 mr-2" />
                          {t('notifications.markAsRead')}
                        </Button>
                      )}
                    </div>
                      );
                    })()}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>}
      </div>
    </MainLayout>
  );
};

export default Notifications;
