import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VideoCard } from './VideoCard';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import type { VideoWithCategory } from '@/entities/video/video.types';

const incrementVideoViewCount = vi.fn().mockResolvedValue({ data: 1201 });

vi.mock('@/entities/video/video.api', () => ({
  incrementVideoViewCount: (...args: unknown[]) => incrementVideoViewCount(...args),
}));

const sampleVideo: VideoWithCategory = {
  id: 'video-1',
  slug: 'learning-react',
  youtube_id: 'abc123DEF45',
  title: 'Learning React',
  description: 'React basics',
  channel_name: 'Test Curator',
  duration_seconds: 125,
  favorites_count: 10,
  thumbnail_url: 'https://example.com/thumb.jpg',
  language: 'en',
  playlist_add_count: 3,
  category_id: 'cat-1',
  submitted_by: 'user-1',
  view_count: 1200,
  is_featured: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  category: {
    id: 'cat-1',
    name: 'Frontend',
    slug: 'frontend',
    color: '#000000',
    icon: 'BookOpen',
    created_at: new Date().toISOString(),
  },
};

describe('VideoCard', () => {
  it('renders video details', () => {
    renderWithProviders(<VideoCard video={sampleVideo} />);

    const article = screen.getByRole('link', { name: 'Learning React' });

    expect(screen.getByText('Learning React')).toBeInTheDocument();
    expect(screen.getByText('Test Curator')).toBeInTheDocument();
    expect(screen.getByText('2:05')).toBeInTheDocument();
    expect(article.closest('article')).toHaveClass('min-h-[320px]', 'rounded-lg');
    expect(article).toHaveAttribute('href', '/videos/learning-react');
  });

  it('uses the enriched title when the original is unavailable', () => {
    renderWithProviders(<VideoCard video={{ ...sampleVideo, title: sampleVideo.youtube_id, enrichment: { optimized_title: 'React for beginners' } as VideoWithCategory['enrichment'] }} />);
    expect(screen.getByRole('link', { name: 'React for beginners' })).toBeInTheDocument();
  });

  it('allows keyboard activation of a topic without navigating or recording a view', async () => {
    const onTagClick = vi.fn();
    const onClick = vi.fn();
    incrementVideoViewCount.mockClear();
    renderWithProviders(<VideoCard video={{ ...sampleVideo, enrichment: { semantic_tags: ['react', 'react'], short_summary: 'A useful introduction.' } as VideoWithCategory['enrichment'] }} onTagClick={onTagClick} onClick={onClick} />);
    expect(screen.getByText('A useful introduction.')).toBeInTheDocument();
    const tag = screen.getByRole('button', { name: 'react' });
    tag.focus();
    await userEvent.keyboard('{Enter}');
    expect(onTagClick).toHaveBeenCalledWith('react');
    expect(onClick).not.toHaveBeenCalled();
    expect(incrementVideoViewCount).not.toHaveBeenCalled();
  });

  it('keeps creator title, category and duration in casual view without editorial details', () => {
    renderWithProviders(<VideoCard video={{...sampleVideo, enrichment: {short_summary: 'A hidden summary.', semantic_tags: ['react']} as VideoWithCategory['enrichment']}} showDetails={false} />);
    expect(screen.getByRole('link', {name: 'Learning React'})).toBeInTheDocument();
    expect(screen.getByText('Frontend')).toBeInTheDocument();
    expect(screen.getByText('2:05')).toBeInTheDocument();
    expect(screen.queryByText('A hidden summary.')).not.toBeInTheDocument();
    expect(screen.queryByText('react', {exact: true})).not.toBeInTheDocument();
  });

  it('keeps the language and creator readable when metadata is missing', () => {
    renderWithProviders(<VideoCard video={{ ...sampleVideo, language: '', channel_name: '' }} />);
    expect(screen.getByText('Unknown channel')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Learning React' })).toBeInTheDocument();
  });

  it('renders duration in compact cards', () => {
    renderWithProviders(<VideoCard video={sampleVideo} variant="compact" />);

    expect(screen.getByText('2:05')).toBeInTheDocument();
  });

  it('hides duration when it is missing', () => {
    renderWithProviders(<VideoCard video={{ ...sampleVideo, duration_seconds: null }} />);

    expect(screen.queryByText('0:00')).not.toBeInTheDocument();
    expect(screen.queryByText('2:05')).not.toBeInTheDocument();
  });

  it('increments view count with session id on click', async () => {
    window.localStorage.setItem('video-vault-session-id', 'session-123');
    const user = userEvent.setup();

    renderWithProviders(<VideoCard video={sampleVideo} />);
    await user.click(screen.getByRole('link', { name: 'Learning React' }));

    expect(incrementVideoViewCount).toHaveBeenCalledWith('video-1', 'session-123');
  });
});
