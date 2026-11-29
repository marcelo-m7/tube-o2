import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { TopicExplorer } from './TopicExplorer';

const topics = [{ tag: 'Cálculo', video_count: 15 }, { tag: 'React', video_count: 50 }, ...Array.from({length: 8}, (_, i) => ({tag: 'topic ' + i, video_count: 10-i}))];
describe('TopicExplorer', () => {
  it('ranks topics by global counts and exposes selected state', async () => {
    const onToggle = vi.fn();
    renderWithProviders(<TopicExplorer topics={topics} selected={['React']} loading={false} error={false} onToggle={onToggle} onRetry={vi.fn()} />);
    const react = screen.getByRole('button', { name: 'React 50' });
    expect(react).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'topic 7 3' })).not.toBeInTheDocument();
    await userEvent.click(react);
    expect(onToggle).toHaveBeenCalledWith('React');
  });

  it('finds accented topics using unaccented search', async () => {
    renderWithProviders(<TopicExplorer topics={topics} selected={[]} loading={false} error={false} onToggle={vi.fn()} onRetry={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', {name: 'More topics'}));
    await userEvent.type(screen.getByRole('searchbox', {name: 'Find a topic'}), 'calculo');
    expect(screen.getByRole('button', {name: 'Cálculo 15'})).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'React 50'})).not.toBeInTheDocument();
  });
});
