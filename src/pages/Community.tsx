import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase/PageHero';
import { CatalogState } from '@/components/showcase/CatalogState';
import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { useTranslation } from 'react-i18next';
import { Users, User as UserIcon, Video, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate, Link } from 'react-router-dom';
import { useContributorCount, useProfiles } from '@/features/profile/queries/useProfile';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useMetaTags } from '@/shared/hooks/useMetaTags';

const Community = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  useMetaTags({
    title: `${t('community.title')} | Tube O2`,
    description: t('community.description'),
  });

  const { data: contributorCount, isLoading: contributorCountLoading, isError: contributorCountError } = useContributorCount();
  const { data: profiles, isLoading: profilesLoading, isError: profilesError, refetch: refetchProfiles } = useProfiles();

  return (
    <MainLayout>
      <PageHero compact className="border-b border-border/15" title={t('community.title')} description={t('community.description')} />
      <div className="container min-w-0 space-y-6 py-5 sm:py-7">
        
        <div className="flex min-w-0 items-center gap-4 rounded-lg border border-border/30 bg-card p-4 sm:p-5">
          <div className="shrink-0 rounded-lg bg-primary p-3 text-primary-foreground">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-sm font-semibold normal-case tracking-normal">{t('community.totalContributors')}</h2>
            {contributorCountLoading ? (
              <Skeleton className="h-6 w-24 mt-1" />
            ) : contributorCountError ? (
              <p className="text-sm text-muted-foreground">—</p>
            ) : (
              <p className="text-xl font-bold tabular-nums">
                {t('community.contributorsCount', { count: contributorCount ?? 0 })}
              </p>
            )}
          </div>
        </div>

        <h2 className="flex items-center gap-2 text-xl font-bold normal-case tracking-normal">
          <UserIcon className="h-5 w-5 text-muted-foreground" />
          {t('community.allUsers')}
        </h2>

        {profilesLoading ? (
          <CatalogLoading variant="people" />
        ) : profilesError ? (
          <CatalogState kind="error" title={t('community.loadUsersError')} action={<Button onClick={() => void refetchProfiles()}>{t('common.retry')}</Button>} />
        ) : profiles && profiles.length > 0 ? (
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {profiles.map((profile) => (
              <Link
                key={profile.id}
                to={`/profile/${encodeURIComponent(profile.username || '')}`}
                className="group flex min-w-0 items-center gap-3 rounded-lg border border-border/30 bg-card p-4 transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar className="h-12 w-12 shrink-0 border border-border">
                  <AvatarImage src={profile.avatar_url || undefined} alt={profile.display_name || profile.username || t('common.anonymous')} />
                  <AvatarFallback className="bg-primary text-primary-foreground text-lg font-semibold">
                    {profile.display_name ? profile.display_name[0].toUpperCase() : (profile.username ? profile.username[0].toUpperCase() : <UserIcon className="w-6 h-6" />)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                   <h3 className="line-clamp-1 break-words text-base font-semibold normal-case tracking-normal">
                    {profile.display_name || profile.username || t('common.anonymous')}
                  </h3>
                  {profile.username && (
                    <p className="text-sm text-muted-foreground line-clamp-1">@{profile.username}</p>
                  )}
                  {profile.submissions_count > 0 && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                      <Video className="w-3 h-3" />
                      {t('community.submissionsCount', { count: profile.submissions_count })}
                    </p>
                  )}
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            ))}
          </div>
        ) : (
          <CatalogState kind="empty" icon={UserIcon} title={t('community.noUsersFoundTitle')} description={t('community.noUsersFoundDescription')} action={<Button onClick={() => navigate('/playlists/new')}>{t('community.createFirstPlaylist')}</Button>} />
        )}
      </div>
    </MainLayout>
  );
};

export default Community;