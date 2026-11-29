import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { Footer } from './Footer';

describe('Footer', () => {
  it('renders the global navigation map with the imports route', () => {
    renderWithProviders(<Footer />);

    expect(screen.getByRole('heading', { name: /platform/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /learning/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /community/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /institutional/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /imports/i })).toHaveAttribute('href', '/submissions');
    expect(screen.getByRole('link', {name:'GitHub'})).toHaveAttribute('href','https://github.com/marcelo-m7/tube-o2');
    expect(screen.queryByRole('heading', {name:/live on tube o2/i})).not.toBeInTheDocument();
    expect(screen.queryByRole('link', {name:/linkedin|instagram/i})).not.toBeInTheDocument();
  });
});
