import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { ChaosDiscovery } from './ChaosDiscovery';

const mockDiscover = vi.hoisted(() => vi.fn());
vi.mock('@/features/categories/queries/useCategories', () => ({
  useCategories: () => ({ data: [{ id: 'memes', slug: 'memes-iconicos' }], isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock('../chaosDiscovery', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../chaosDiscovery')>();
  return { ...actual, discoverChaosVideo: mockDiscover };
});

describe('ChaosDiscovery cultural secrets', () => {
  it('reveals, cycles and closes secrets without requesting videos', () => {
    renderWithProviders(<ChaosDiscovery />);
    const trigger = screen.getByRole('button', { name: 'Psst…' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Another secret' })).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const original = screen.getByRole('status').textContent;
    const next = screen.getByRole('button', { name: 'Another secret' });
    const messages = new Set([original]);
    for (let i = 0; i < 3; i++) {
      fireEvent.click(next);
      messages.add(screen.getByRole('status').textContent);
    }
    expect(messages.size).toBe(4);
    fireEvent.click(next);
    expect(screen.getByRole('status').textContent).toBe(original);
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(mockDiscover).not.toHaveBeenCalled();
  });
});
