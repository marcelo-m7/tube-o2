import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { CatalogLoading } from './CatalogLoading';

describe('catalog loading', () => {
  it.each([['video',8],['collection',6],['poster',6],['film',4],['rail',4],['people',6],['list',5]] as const)(
    'renders bounded, noninteractive placeholders for %s', (variant, count) => {
      renderWithProviders(<CatalogLoading variant={variant} />);
      const status = screen.getByRole('status');
      expect(status).toHaveAttribute('aria-busy','true');
      expect(status).toHaveAccessibleName();
      expect(status.firstElementChild).toHaveAttribute('aria-hidden','true');
      expect(status.firstElementChild?.children).toHaveLength(count);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    },
  );
  it('uses poster geometry in the dark TV catalog', () => {
    renderWithProviders(<CatalogLoading variant="poster" tone="dark" />);
    const poster = screen.getByRole('status').firstElementChild?.firstElementChild;
    expect(poster).toHaveClass('bg-zinc-900');
    expect(poster?.firstElementChild).toHaveClass('aspect-[2/3]');
    expect(poster?.children).toHaveLength(1);
  });
});
