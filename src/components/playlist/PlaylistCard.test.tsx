import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { PlaylistCard } from './PlaylistCard';
import type { Playlist } from '@/entities/playlist/playlist.types';

const sample = { id: 'collection-1', name: 'Internet classics', description: 'A collection of favourites', is_public: false, is_ordered: false, video_count: 7, language: 'en', metadata: {} } as Playlist;

describe('PlaylistCard visual contract', () => {
  it('keeps the private status accessible and the existing destination', () => {
    renderWithProviders(<PlaylistCard playlist={sample} />);
    const link = screen.getByRole('link', { name: /Internet classics/i });
    expect(link).toHaveAttribute('href', '/playlists/collection-1');
    expect(link).toHaveAccessibleName(/Private collection/i);
    expect(link).toHaveClass('rounded-lg', 'min-w-0');
  });
  it('retains the compact collection title and omits the detailed description', () => {
    renderWithProviders(<PlaylistCard playlist={{ ...sample, is_public: true }} compact />);
    expect(screen.getByRole('link', { name: /Internet classics/i })).toBeInTheDocument();
    expect(screen.queryByText('Private collection')).not.toBeInTheDocument();
    expect(screen.queryByText('A collection of favourites')).not.toBeInTheDocument();
  });
});
