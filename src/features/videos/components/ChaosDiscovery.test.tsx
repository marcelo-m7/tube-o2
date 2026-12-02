import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { ChaosDiscovery } from './ChaosDiscovery';

const mockDiscover = vi.hoisted(() => vi.fn());
vi.mock('@/features/categories/queries/useCategories', () => ({
  useCategories: () => ({ data: [{ id: 'memes', slug: 'memes-iconicos', name: 'Memes' }, { id: 'culture', slug: 'cultura', name: 'Culture' }], isLoading: false, isError: false, refetch: vi.fn() }),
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

it('requests only the selected theme when the viewer explicitly asks', async () => {
  mockDiscover.mockReset();
  mockDiscover.mockResolvedValue(undefined);
  renderWithProviders(<ChaosDiscovery />);
  const select = screen.getByRole('combobox', {name:'Choose a discovery theme'});
  fireEvent.change(select,{target:{value:'cultura'}});
  expect(mockDiscover).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Show me a gem'}));
  await waitFor(()=>expect(mockDiscover).toHaveBeenCalledWith(expect.any(Array),undefined,undefined,'cultura',undefined));
  expect(await screen.findByText(/No more gems in this theme/)).toBeVisible();
});
