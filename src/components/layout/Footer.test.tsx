import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { Footer } from './Footer';

describe('Footer', () => {
  it('keeps legal links unique and offers a content shortcut', () => {
    renderWithProviders(<Footer />);
    expect(screen.getByRole('navigation', { name: 'Navigation' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Privacy' })).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: 'Terms' })).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: 'Cookies' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Back to content' })).toHaveAttribute('href', '#main-content');
  });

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
