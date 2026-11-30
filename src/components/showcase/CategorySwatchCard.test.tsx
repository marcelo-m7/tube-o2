import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { CategorySwatchCard } from './CategorySwatchCard';

const category = { id: 'memes', slug: 'memes-iconicos', name: 'Memes', icon: 'folder', color: '#efff00', video_count: 8 };

describe('CategorySwatchCard editorial mode', () => {
  it('renders a localized caption and preserves the catalog destination', () => {
    renderWithProviders(<CategorySwatchCard category={category} editorial />);
    expect(screen.getByText('Gems that deserve internet heritage status.')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/videos?category=memes');
  });
  it('does not invent a caption for unknown categories', () => {
    renderWithProviders(<CategorySwatchCard category={{ ...category, slug: 'other' }} editorial />);
    expect(screen.queryByText('Gems that deserve internet heritage status.')).not.toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/videos?category=memes');
  });
  it('keeps editorial copy opt-in for other pages', () => {
    renderWithProviders(<CategorySwatchCard category={category} />);
    expect(screen.queryByText('Gems that deserve internet heritage status.')).not.toBeInTheDocument();
  });
});
