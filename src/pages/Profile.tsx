import { useParams, useNavigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { CatalogState } from '@/components/showcase/CatalogState';
import { CatalogLoading } from '@/components/showcase/CatalogLoading';
import { PlaylistCard } from '@/components/playlist/PlaylistCard';
import { useProfileById, useProfileByUsername } from '@/features/profile/queries/useProfile';
import { useVideos } from '@/features/videos/queries/useVideos';
import { usePlaylists } from '@/features/playlists/queries/usePlaylists';
import { useUserSocialAccounts } from '@/features/user_social_accounts'; // Import the new hook
import { useMetaTags } from '@/shared/hooks/useMetaTags';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { CalendarDays, User as UserIcon, Video as VideoIcon, ListVideo, ArrowLeft, Edit, MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/useAuth';
import { VideoCard } from '@/components/video/VideoCard';
import { SocialAccountsDisplay } from '@/components/profile/SocialAccountsDisplay'; // Import the new component
import { useFollowByUsername, useFollowStats, useIsFollowing, useUnfollowByUsername } from '@/features/follows';

const Profile = () => {
  const { t, i18n } = useTranslation();
  const { username } = useParams<{ username: string }>();
  const navigate = useNavigate();
  const { user: authUser, loading: authLoading } = useAuth();
  const { data: currentUserProfile } = useProfileById(authUser?.id);

  const { data: profile, isLoading: profileLoading, isError: profileError, refetch: refetchProfile } = useProfileByUsername(username);
  const isCurrentUser = authUser && profile && authUser.id === profile.id;
  const { data: userVideos, isLoading: videosLoading, isError: videosError, refetch: refetchVideos } = useVideos({
    submittedBy: profile?.id,
    enabled: !!profile?.id,
  });
  const { data: userPlaylists, isLoading: playlistsLoading, isError: playlistsError, refetch: refetchPlaylists } = usePlaylists({
    authorId: profile?.id,
    isPublic: isCurrentUser ? undefined : true,
    enabled: !!profile?.id,
  });
  const { data: socialAccounts, isLoading: socialAccountsLoading } = useUserSocialAccounts(profile?.id); // Fetch social accounts
  const { data: followStats } = useFollowStats(profile?.username || undefined);
  const { data: isFollowing = false } = useIsFollowing(profile?.username || undefined);
  const followMutation = useFollowByUsername();
  const unfollowMutation = useUnfollowByUsername();

  // Set dynamic meta tags for social media sharing
  useMetaTags({
    title: profile?.display_name
      ? t('profile.metaTitle', { name: profile.display_name })
      : t('profile.defaultMetaTitle'),
    description: profile?.bio || t('profile.metaDescription', { name: profile?.display_name || profile?.username || t('common.anonymous') }),
  });

  if (profileLoading || authLoading || socialAccountsLoading) {
    return (
      <MainLayout>
      <div className="container min-w-0 py-5 sm:py-7">
          <Skeleton className="h-10 w-48 mb-6" />
          <div className="flex items-center gap-4 mb-8">
            <Skeleton className="w-24 h-24 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-5 w-32" />
            </div>
          </div>
          <Skeleton className="h-24 w-full mb-8" />
          <Skeleton className="h-8 w-64 mb-6" />
          <CatalogLoading variant="video" />
        </div>
    </MainLayout>
    );
  }

  if (profileError || !profile) {
    return (
      <MainLayout>
        <div className="container py-5 sm:py-7">
          <CatalogState kind={profileError ? 'error' : 'empty'} icon={UserIcon}
            title={t(profileError ? 'profile.loadErrorTitle' : 'profile.notFoundTitle')}
            description={t(profileError ? 'profile.loadErrorDescription' : 'profile.notFoundDescription')}
            action={profileError ? <Button onClick={() => void refetchProfile()}>{t('common.retry')}</Button> : <Button onClick={() => navigate('/community')}>{t('community.title')}</Button>} />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="container min-w-0 py-5 sm:py-7">
        <Button
          variant="ghost"
          onClick={() => navigate('/community')}
          className="min-h-11 text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          {t('community.title')}
        </Button>

        {/* Profile Header */}
        <div className="flex min-w-0 flex-col items-center gap-4 rounded-lg border border-border/30 bg-card p-4 sm:flex-row sm:items-start sm:gap-6 sm:p-6 mb-6">
          <Avatar className="h-24 w-24 shrink-0 border-2 border-primary">
            <AvatarImage src={profile.avatar_url || undefined} alt={profile.display_name || profile.username || t('common.anonymous')} />
            <AvatarFallback className="bg-primary text-primary-foreground text-3xl font-semibold">
              {profile.display_name ? profile.display_name[0].toUpperCase() : (profile.username ? profile.username[0].toUpperCase() : <UserIcon className="w-12 h-12" />)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <h1 className="break-words text-3xl font-black normal-case tracking-normal">{profile.display_name || profile.username}</h1>
            <p className="break-all text-muted-foreground text-base">@{profile.username}</p>
            <div className="flex items-center justify-center sm:justify-start gap-2 text-sm text-muted-foreground mt-2">
              <CalendarDays className="w-4 h-4" />
              <span>{t('profile.joinedOn', { date: new Date(profile.created_at).toLocaleDateString(i18n.language) })}</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-sm sm:justify-start">
              <div>
                <span className="font-semibold">{followStats?.followersCount ?? '—'}</span>{' '}
                <span className="text-muted-foreground">{t('socialProfile.followers')}</span>
              </div>
              <div>
                <span className="font-semibold">{followStats?.followingCount ?? '—'}</span>{' '}
                <span className="text-muted-foreground">{t('socialProfile.following')}</span>
              </div>
            </div>
            {profile.bio && (
              <p className="text-muted-foreground mt-4 max-w-xl whitespace-pre-wrap [overflow-wrap:anywhere]">
                {profile.bio}
              </p>
            )}
            {socialAccounts && socialAccounts.length > 0 && (
              <div className="mt-4">
                <SocialAccountsDisplay socialAccounts={socialAccounts} />
              </div>
            )}
            {isCurrentUser && (
              <Button onClick={() => navigate('/profile/edit')} className="mt-4 min-h-11 gap-2">
                <Edit className="w-4 h-4" />
                {t('profile.editProfile')}
              </Button>
            )}
            {!isCurrentUser && authUser && profile.username && (
              <div className="mt-4 flex flex-wrap gap-2 justify-center sm:justify-start [&_button]:min-h-11 [&_button]:whitespace-normal">
                <Button
                  variant={isFollowing ? 'outline' : 'default'}
                  onClick={() => {
                    if (isFollowing) {
                      unfollowMutation.mutate({
                        targetUsername: profile.username as string,
                        currentUsername: currentUserProfile?.username || undefined,
                      });
                      return;
                    }

                    followMutation.mutate({
                      targetUsername: profile.username as string,
                      currentUsername: currentUserProfile?.username || undefined,
                    });
                  }}
                  disabled={followMutation.isPending || unfollowMutation.isPending}
                >
                  {isFollowing ? t('socialProfile.unfollow') : t('socialProfile.follow')}
                </Button>
                <Button variant="outline" onClick={() => navigate(`/messages?${new URLSearchParams({ with: profile.username || '' })}`)}>
                  <MessageCircle className="w-4 h-4 mr-2" />
                  {t('socialProfile.sendMessage')}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* User Videos */}
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
          <VideoIcon className="w-6 h-6 text-primary" />
          {t('profile.uploadedVideos')}
        </h2>
        {videosLoading ? (
          <CatalogLoading variant="video" />
        ) : videosError ? (
          <CatalogState kind="error" title={t('profile.videosLoadError')} action={<Button onClick={() => void refetchVideos()}>{t('common.retry')}</Button>} />
        ) : userVideos && userVideos.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {userVideos.map(video => <VideoCard key={video.id} video={video} variant="default" />)}
          </div>
        ) : (
          <CatalogState kind="empty" icon={VideoIcon} title={t('profile.noVideosTitle')} description={t('profile.noVideosDescription')} action={isCurrentUser ? <Button onClick={() => navigate('/submit')}>{t('profile.uploadFirstVideo')}</Button> : undefined} />
        )}

        {/* User Playlists */}
        <h2 className="text-2xl font-bold mt-12 mb-6 flex items-center gap-2">
          <ListVideo className="w-6 h-6 text-accent" />
          {t('profile.createdPlaylists')}
        </h2>
        {playlistsLoading ? (
          <CatalogLoading variant="collection" />
        ) : playlistsError ? (
          <CatalogState kind="error" title={t('profile.playlistsLoadError')} action={<Button onClick={() => void refetchPlaylists()}>{t('common.retry')}</Button>} />
        ) : userPlaylists && userPlaylists.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {userPlaylists.map(playlist => <PlaylistCard key={playlist.id} playlist={playlist} />)}
          </div>
        ) : (
          <CatalogState kind="empty" icon={ListVideo} title={t('profile.noPlaylistsTitle')} description={t('profile.noPlaylistsDescription')} action={isCurrentUser ? <Button onClick={() => navigate('/playlists/new')}>{t('profile.createFirstPlaylist')}</Button> : undefined} />
        )}
      </div>
    </MainLayout>
  );
};

export default Profile;