import { describe, expect, it } from 'vitest';
import { directMessageKeys } from './direct_message/direct_message.keys';
import { notificationKeys } from './notification/notification.keys';
import { videoKeys } from './video/video.keys';
import { playlistKeys } from './playlist/playlist.keys';
import { profileKeys } from './profile/profile.keys';
import { categoryKeys } from './category/category.keys';
import { videoSubmissionKeys } from './video_submission/video_submission.keys';
import { videoAnalysisJobKeys } from './video_analysis_job/video_analysis_job.keys';
import { courseKeys } from './course/course.keys';

describe('query key factories', () => {
  it('isolates personal TV progress by user and from learning paths', () => {
    expect(playlistKeys.recentTv('alice')).not.toEqual(playlistKeys.recentTv('bob'));
    expect(playlistKeys.recentTv('alice')).not.toEqual(playlistKeys.recentLearning('alice'));
  });
  it('isolates TV Tube catalog queries from other collections', () => {
    expect(playlistKeys.list({isPublic: true, tvTube: true})).not.toEqual(playlistKeys.list({isPublic: true}));
  });
  it('isolates private message and notification caches by account', () => {
    expect(directMessageKeys.inbox('alice')).not.toEqual(directMessageKeys.inbox('bob'));
    expect(directMessageKeys.conversation('alice', 'charlie')).not.toEqual(directMessageKeys.conversation('bob', 'charlie'));
    expect(directMessageKeys.unreadCount('alice')).not.toEqual(directMessageKeys.unreadCount(null));
    expect(notificationKeys.list('alice', 100)).not.toEqual(notificationKeys.list('bob', 100));
    expect(notificationKeys.unreadCount('alice')).not.toEqual(notificationKeys.unreadCount(null));
    expect(notificationKeys.list('alice', 100)).toEqual([...notificationKeys.lists('alice'), 100]);
  });

  it('isolates duration-filtered video caches across pages', () => {
    expect(videoKeys.list({ duration: '5' })).not.toEqual(videoKeys.list({ duration: '15' }));
    expect(videoKeys.infiniteList({ duration: 'long' })).not.toEqual(videoKeys.infiniteList());
    expect(videoKeys.infiniteList({ duration: '30', offset: 24 })).toEqual(videoKeys.infiniteList({ duration: '30' }));
  });

  it('creates stable video keys', () => {
    const params = { searchQuery: 'react', limit: 4, categoryId: 'cat-1' };
    expect(videoKeys.list(params)).toEqual(videoKeys.list({ ...params }));
    expect(videoKeys.list(params)).toEqual(videoKeys.list({ ...params, searchQuery: ' react ' }));
    expect(videoKeys.detail('video-1')).toEqual(['videos', 'detail', 'video-1']);
  });

  it('includes normalized topic tags in recommendation cache keys', () => {
    expect(videoKeys.related('v', 'c', 4, ['web', 'React'])).toEqual(videoKeys.related('v', 'c', 4, [' React ', 'web', 'web']));
    expect(videoKeys.related('v', 'c', 4, ['web'])).not.toEqual(videoKeys.related('v', 'c', 4, ['React']));
    expect(videoKeys.related('v', 'c', 4, ['web', 'Monynha', 'curadoria'])).toEqual(videoKeys.related('v', 'c', 4, ['web']));
  });

  it('normalizes favorite topic metadata cache keys', () => {
    expect(videoKeys.favoriteTopicTags(['b','a','b'])).toEqual(videoKeys.favoriteTopicTags(['a','b']));
    expect(videoKeys.favoriteTopicTags(['a'])).not.toEqual(videoKeys.favoriteTopicTags(['b']));
  });

  it('separates enriched video results from unenriched results', () => {
    expect(videoKeys.list()).toEqual(videoKeys.list({ includeEnrichment: true }));
    expect(videoKeys.list()).not.toEqual(videoKeys.list({ includeEnrichment: false }));
    expect(videoKeys.infiniteList()).not.toEqual(videoKeys.infiniteList({ includeEnrichment: false }));
    expect(videoKeys.list()).not.toEqual(videoKeys.list({projection:'card'}));
    expect(videoKeys.infiniteList()).not.toEqual(videoKeys.infiniteList({projection:'card'}));
    expect(videoKeys.list({includeEnrichment:false})).toEqual(videoKeys.list({includeEnrichment:false,projection:'card'}));
  });

  it('isolates the recent learning cache by user', () => {
    expect(playlistKeys.recentLearning('alice')).not.toEqual(playlistKeys.recentLearning('bob'));
    expect(playlistKeys.recentLearning('alice')).not.toEqual(playlistKeys.recentLearning());
  });

  it('creates stable playlist keys', () => {
    const params = { authorId: 'author-1', filter: 'my' as const };
    expect(playlistKeys.list(params)).toEqual(playlistKeys.list({ ...params }));
    expect(playlistKeys.detail('playlist-1')).toEqual(['playlists', 'detail', 'playlist-1']);
  });

  it('creates stable profile and category keys', () => {
    expect(profileKeys.detail('user-1')).toEqual(['profiles', 'detail', 'user-1']);
    expect(profileKeys.byUsername('jane')).toEqual(['profiles', 'by-username', 'jane']);
    expect(categoryKeys.list()).toEqual(['categories', 'list']);
  });

  it('creates stable video submission keys', () => {
    expect(videoSubmissionKeys.detail('submission-1')).toEqual([
      'video-submissions',
      'detail',
      'submission-1',
    ]);
  });

  it('groups recent and focused submissions for targeted invalidation', () => {
    expect(videoSubmissionKeys.recent(120)).toEqual([...videoSubmissionKeys.recentLists(), 120]);
    expect(videoSubmissionKeys.list(['a', 'b'])).toEqual([...videoSubmissionKeys.lists(), 'a,b']);
  });

  it('creates stable video analysis job keys', () => {
    expect(videoAnalysisJobKeys.byVideo('video-1')).toEqual([
      'video-analysis-jobs',
      'by-video',
      'video-1',
    ]);
    expect(videoAnalysisJobKeys.list({ status: 'pending', limit: 10 })).toEqual([
      'video-analysis-jobs',
      'list',
      { status: 'pending', limit: 10 },
    ]);
  });

  it('creates stable course health keys', () => {
    expect(courseKeys.healthList({ courseCode: 'LESTI' })).toEqual([
      'courses',
      'health',
      { courseCode: 'LESTI' },
    ]);
    expect(courseKeys.healthList()).toEqual(['courses', 'health', { courseCode: '' }]);
  });
});
