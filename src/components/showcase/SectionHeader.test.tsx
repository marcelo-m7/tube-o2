import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SectionHeader } from './SectionHeader';

describe('SectionHeader', () => {
  it('keeps the heading association, description and action in compact layouts', () => {
    render(<section aria-labelledby="collection-title"><SectionHeader compact id="collection-title" title="Collections" description="Discover more" action={<button type="button">Explore</button>} /></section>);
    expect(screen.getByRole('region', { name: 'Collections' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Collections' })).toHaveClass('text-2xl');
    expect(screen.getByText('Discover more')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Explore' })).toBeInTheDocument();
  });

  it('preserves the larger default heading for other routes', () => {
    render(<SectionHeader title="Learning" />);
    expect(screen.getByRole('heading', { name: 'Learning' })).toHaveClass('md:text-5xl');
  });
});
