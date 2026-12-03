import { describe, expect, it, vi, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ShareLinkButton } from './ShareLinkButton';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const exports = vi.hoisted(() => ({ renderShareCard: vi.fn(), saveShareCard: vi.fn() }));
vi.mock('@/shared/lib/shareCards', () => exports);
vi.mock('@/shared/lib/notify', () => ({ notify: { success: vi.fn(), error: vi.fn() } }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  exports.renderShareCard.mockReset();
  exports.saveShareCard.mockReset();
});

describe('Share Studio', () => {
  it('downloads the exact PNG displayed in the optional preview', async () => {
    const blob = new Blob(['preview'], { type: 'image/png' });
    const createObjectURL = vi.fn(() => 'blob:preview-card');
    const revokeObjectURL = vi.fn();
    const NativeURL = globalThis.URL;
    vi.stubGlobal('URL', class extends NativeURL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = revokeObjectURL;
    });
    exports.renderShareCard.mockResolvedValue(blob);
    render(<ShareLinkButton title="Preview video" path="/videos/test-video" />);
    fireEvent.click(screen.getByRole('button', { name: 'socialShare.share' }));
    expect(exports.renderShareCard).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'socialShare.showCardPreview' }));
    const preview = await screen.findByRole('img', { name: 'socialShare.cardPreviewAlt' });
    expect(preview).toHaveAttribute('src', 'blob:preview-card');
    fireEvent.click(screen.getByRole('button', { name: 'socialShare.cardExport' }));
    await waitFor(() => expect(exports.saveShareCard).toHaveBeenCalledWith(blob, 'story'));
    expect(exports.renderShareCard).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'socialShare.hideCardPreview' }));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview-card');
  });

  it('exports the selected format with an explicitly chosen timestamp', async () => {
    const blob = new Blob(['png'], { type: 'image/png' });
    exports.renderShareCard.mockResolvedValue(blob);
    render(<ShareLinkButton title="A video" path="/videos/test-video" image="https://example.com/cover.jpg" getPosition={() => 62} />);
    fireEvent.click(screen.getByRole('button', { name: 'socialShare.share' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'socialShare.startAt' }));
    const square = screen.getByRole('button', { name: /socialShare.format.square/ });
    fireEvent.click(square);
    expect(square).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'socialShare.cardExport' }));
    await waitFor(() => expect(exports.saveShareCard).toHaveBeenCalledWith(blob, 'square'));
    expect(exports.renderShareCard).toHaveBeenCalledWith(expect.objectContaining({ title: 'A video', image: 'https://example.com/cover.jpg', timestamp: 62 }), 'square');
  });

  it('only adds a playback timestamp after explicit opt-in', () => {
    render(<ShareLinkButton title="A video" path="/videos/test-video" getPosition={() => 62.9} />);
    fireEvent.click(screen.getByRole('button', { name: 'socialShare.share' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    const link = screen.getByRole('textbox', { name: 'socialShare.link' });
    expect(link).toHaveValue('https://open2.tech/videos/test-video');
    fireEvent.click(screen.getByRole('checkbox', { name: 'socialShare.startAt' }));
    expect(link).toHaveValue('https://open2.tech/videos/test-video?t=62');
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '90' } });
    expect(link).toHaveValue('https://open2.tech/videos/test-video?t=90');
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', 'https://wa.me/?text=A%20video%0Ahttps%3A%2F%2Fopen2.tech%2Fvideos%2Ftest-video%3Ft%3D90');
  });

  it('does not present a playback timestamp for a collection', () => {
    render(<ShareLinkButton title="Collection" path="/playlists/example" />);
    fireEvent.click(screen.getByRole('button', { name: 'socialShare.share' }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'socialShare.link' })).toHaveValue('https://open2.tech/playlists/example');
  });
});
