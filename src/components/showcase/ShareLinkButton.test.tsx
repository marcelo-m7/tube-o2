import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ShareLinkButton } from './ShareLinkButton';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe('Share Studio', () => {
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
