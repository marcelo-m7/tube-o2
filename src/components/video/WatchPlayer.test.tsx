import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { WATCH_PREFERENCES_KEY } from '@/features/videos/playerPreferences';
import { WatchPlayer } from './WatchPlayer';

vi.mock('@/features/videos/useYouTubePlayer', () => ({
  useYouTubePlayer: () => ({ hostRef: { current: null }, playerRef: { current: null } }),
}));

beforeEach(() => {
  localStorage.removeItem(WATCH_PREFERENCES_KEY);
});

describe('WatchPlayer shortcut help', () => {
  it('opens help with a shifted question mark and closes it before leaving theater mode', () => {
    const onTheaterChange = vi.fn();
    renderWithProviders(<WatchPlayer videoId="test" title="Video" theater onTheaterChange={onTheaterChange} focusMode={false} onFocusModeChange={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Keyboard shortcuts' });
    fireEvent.keyDown(document.body, { key: '?', shiftKey: true });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Show / hide shortcuts')).toBeVisible();
    fireEvent.keyDown(document.body, { key: '?', shiftKey: true, repeat: true });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
    expect(onTheaterChange).not.toHaveBeenCalled();
    fireEvent.keyDown(button, { key: 'Escape' });
    expect(onTheaterChange).toHaveBeenCalledWith(false);
  });

  it('respects disabled shortcuts while leaving the help button available', async () => {
    renderWithProviders(<WatchPlayer videoId="test" title="Video" theater={false} onTheaterChange={vi.fn()} focusMode={false} onFocusModeChange={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Keyboard shortcuts' });
    await userEvent.click(button);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Enable Tube O2 shortcuts' }));
    await userEvent.click(button);
    fireEvent.keyDown(document.body, { key: '?', shiftKey: true });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).not.toHaveAttribute('aria-keyshortcuts');
    await userEvent.click(button);
    expect(screen.getByRole('checkbox', { name: 'Enable Tube O2 shortcuts' })).not.toBeChecked();
  });
});
