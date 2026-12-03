import { lazy, Suspense } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { RouteErrorBoundary } from '@/components/RouteErrorBoundary';

function BrokenRoute(): never {
  throw new Error('private-debug-detail');
}

function RoutesProbe({ broken: Broken }: { broken: React.ComponentType }) {
  const { pathname } = useLocation();
  return pathname === '/broken' ? <Broken /> : <h1>Home content</h1>;
}

describe('route recovery', () => {
  it('contains render errors and recovers by navigating home without displaying raw errors', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      renderWithProviders(<RouteErrorBoundary><RoutesProbe broken={BrokenRoute} /></RouteErrorBoundary>, { route: '/broken' });
      const heading = await screen.findByRole('heading', { name: "This page couldn't load" });
      expect(heading).toHaveFocus();
      expect(screen.queryByText('private-debug-detail')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reload page' })).toHaveAccessibleDescription('Reloading may discard unsaved changes.');
      await userEvent.click(screen.getByRole('link', { name: 'Back to Home' }));
      expect(screen.getByRole('heading', { name: 'Home content' })).toBeInTheDocument();
    } finally { log.mockRestore(); }
  });

  it('catches a rejected lazy import instead of leaving a suspense loader indefinitely', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const FailedImport = lazy(() => Promise.reject(new Error('Failed to fetch dynamically imported module')));
      renderWithProviders(<RouteErrorBoundary><Suspense fallback={<p role="status">Loading</p>}><RoutesProbe broken={FailedImport} /></Suspense></RouteErrorBoundary>, { route: '/broken' });
      expect(await screen.findByRole('heading', { name: "This page couldn't load" })).toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('link', { name: 'Back to Home' }));
      expect(screen.getByRole('heading', { name: 'Home content' })).toBeInTheDocument();
    } finally { log.mockRestore(); }
  });
});
