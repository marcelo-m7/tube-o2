import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CatalogFilterPanel, CatalogSearchField } from './CatalogFilters';

describe('shared catalog filters', () => {
  it('keeps search accessible and controlled by the parent', () => {
    const change = vi.fn();
    const { rerender } = render(<CatalogFilterPanel data-testid="filters"><CatalogSearchField aria-label="Search videos" value="music" onChange={event => change(event.target.value)} /></CatalogFilterPanel>);
    const field = screen.getByRole('searchbox', { name: 'Search videos' });
    expect(field).toHaveValue('music');
    fireEvent.change(field, { target: { value: 'cinema' } });
    expect(change).toHaveBeenCalledWith('cinema');
    rerender(<CatalogFilterPanel><CatalogSearchField aria-label="Search videos" value="cinema" disabled /></CatalogFilterPanel>);
    expect(screen.getByRole('searchbox')).toBeDisabled();
    expect(screen.getByRole('searchbox')).toHaveValue('cinema');
  });
});
