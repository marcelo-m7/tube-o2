import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { CatalogLoading } from './CatalogLoading';
import { CatalogState } from './CatalogState';

describe('shared catalog states', () => {
  it('announces one busy state and hides decorative placeholders', () => {
    renderWithProviders(<CatalogLoading variant="detail" count={2} />);
    const status = screen.getByRole('status', {name:'Loading...'});
    expect(status).toHaveAttribute('aria-busy','true');
    const placeholders = status.querySelector('[aria-hidden="true"]');
    expect(placeholders?.children).toHaveLength(2);
  });
  it('bounds placeholder counts', () => {
    renderWithProviders(<CatalogLoading variant="detail" count={500} />);
    expect(screen.getByRole('status').querySelector('[aria-hidden="true"]')?.children).toHaveLength(12);
  });
  it('exposes an alert for errors and keeps recovery controls outside it', () => {
    renderWithProviders(<CatalogState compact kind="error" title="Could not load" description="Try again later" action={<button>Retry</button>} />);
    const alert=screen.getByRole('alert');
    expect(alert).toHaveTextContent('Could not load');
    expect(within(alert).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Retry'})).toBeInTheDocument();
  });
});
