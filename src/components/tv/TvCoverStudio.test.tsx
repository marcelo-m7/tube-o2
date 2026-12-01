import { useState } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { server } from '@/shared/test/mswServer';
import { TvCoverStudio } from '@/components/tv/TvCoverStudio';

const item = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Café com histórias',
  video_count: 2,
} as Playlist;

function OpenStudio() {
  const [selected, setSelected] = useState<Playlist | null>(item);
  return <TvCoverStudio item={selected} onClose={() => setSelected(null)} />;
}

describe('TV cover studio', () => {
  it('checks readiness without requesting a generated image and blocks known configuration failures', async () => {
    const requests: unknown[] = [];
    server.use(http.post('*/functions/v1/generate-tv-cover', async ({ request }) => {
      requests.push(await request.json());
      return HttpResponse.json({ ready: false, reason: 'authorization' });
    }));
    renderWithProviders(<OpenStudio />);
    const user = userEvent.setup();
    const dialog = screen.getByRole('dialog', { name: /ai cover studio/i });
    await user.click(within(dialog).getByRole('button', { name: /check configuration/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/authorized administrator/i);
    expect(within(dialog).getByRole('button', { name: /generate cover/i })).toBeDisabled();
    expect(requests).toEqual([{ action: 'check' }]);
  });

  it('lets the editor retry the same collection after a failed generation', async () => {
    const requests: unknown[] = [];
    server.use(http.post('*/functions/v1/generate-tv-cover', async ({ request }) => {
      requests.push(await request.json());
      if (requests.length === 1) return HttpResponse.json({ code: 'GENERATION_FAILED' }, { status: 500 });
      return HttpResponse.json({ path: item.id + '/cover.webp', reused: false });
    }));

    renderWithProviders(<OpenStudio />);
    const user = userEvent.setup();
    const dialog = screen.getByRole('dialog', { name: /ai cover studio/i });
    expect(within(dialog).getByText(item.name)).toBeVisible();

    const generate = within(dialog).getByRole('button', { name: /generate cover/i });
    await user.click(generate);
    expect(await within(dialog).findByRole('alert')).toBeVisible();
    await user.click(generate);

    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(requests).toEqual([{ playlistId: item.id }, { playlistId: item.id }]);
  });
});
