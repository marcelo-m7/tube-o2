import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { HomeDiscoveryNavigator } from './HomeEditorialDiscovery';

describe('homepage discovery navigation', () => {
  it('links to real film, nostalgia and collection routes', () => {
    renderWithProviders(<HomeDiscoveryNavigator />);
    const nav = screen.getByRole('navigation', { name: 'Pick your vibe' });
    expect(within(nav).getByRole('link', {name:'Films'})).toHaveAttribute('href','/tv-tube?view=films');
    expect(within(nav).getByRole('link', {name:'Nostalgia corner'})).toHaveAttribute('href','/tv-tube?genre=nostalgia');
    expect(within(nav).getByRole('link', {name:'Explore collections'})).toHaveAttribute('href','/playlists?type=collection');
    expect(screen.getByRole('link', {name:'Up to 5 min'})).toHaveAttribute('href','/videos?duration=5');
  });
});
