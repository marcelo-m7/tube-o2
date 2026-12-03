import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { isAppleMobile, PwaInstallAction, PwaInstallProvider } from './PwaInstall';

function firePrompt(prompt: () => Promise<unknown>) {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
  act(() => { window.dispatchEvent(event); });
  return event;
}

afterEach(() => vi.restoreAllMocks());

describe('contextual PWA install action', () => {
  it('does not render a native install action without a browser event', () => {
    renderWithProviders(<PwaInstallProvider><PwaInstallAction /></PwaInstallProvider>);
    expect(screen.queryByRole('button', { name: 'Install Tube O2' })).not.toBeInTheDocument();
  });

  it('captures an event without prompting and consumes it on explicit interaction', async () => {
    const prompt = vi.fn(async () => undefined);
    renderWithProviders(<PwaInstallProvider><PwaInstallAction /></PwaInstallProvider>);
    const event = firePrompt(prompt);
    expect(event.defaultPrevented).toBe(true);
    expect(prompt).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Install Tube O2' }));
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Install Tube O2' })).not.toBeInTheDocument();
  });

  it('hides the action after appinstalled', () => {
    renderWithProviders(<PwaInstallProvider><PwaInstallAction /></PwaInstallProvider>);
    firePrompt(vi.fn(async () => undefined));
    expect(screen.getByRole('button', { name: 'Install Tube O2' })).toBeVisible();
    act(() => { window.dispatchEvent(new Event('appinstalled')); });
    expect(screen.queryByRole('button', { name: 'Install Tube O2' })).not.toBeInTheDocument();
  });

  it('reports a rejected prompt without automatically trying again', async () => {
    const prompt = vi.fn(async () => { throw new Error('unavailable'); });
    renderWithProviders(<PwaInstallProvider><PwaInstallAction /></PwaInstallProvider>);
    firePrompt(prompt);
    await userEvent.click(screen.getByRole('button', { name: 'Install Tube O2' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Could not open installation.'));
    expect(prompt).toHaveBeenCalledTimes(1);
  });

  it('recognizes iPad desktop-mode user agents without classifying desktop Mac as mobile', () => {
    expect(isAppleMobile({ userAgent: 'iPhone', platform: 'iPhone', maxTouchPoints: 5 })).toBe(true);
    expect(isAppleMobile({ userAgent: 'Macintosh', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true);
    expect(isAppleMobile({ userAgent: 'Macintosh', platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
  });
});
