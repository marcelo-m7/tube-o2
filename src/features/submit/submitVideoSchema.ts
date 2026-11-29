import { z } from 'zod';

export function extractSubmitVideoId(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    const host = url.hostname.toLowerCase();
    const segments = url.pathname.split('/').filter(Boolean);
    let id: string | null = null;
    if (host === 'youtu.be' || host === 'www.youtu.be') {
      if (segments.length === 1) id = segments[0];
    } else if (['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      else if (segments.length === 2 && ['shorts','embed','live','v','watch'].includes(segments[0])) id = segments[1];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

export const submitVideoSchema = z.object({
  youtubeUrl: z
    .string().trim()
    .url('submit.error.invalidUrl')
    .refine((url) => !!extractSubmitVideoId(url), 'submit.error.notYoutubeUrl'),
  description: z.string().max(500, 'submit.error.descriptionMaxLength').optional().or(z.literal('')),
  categoryId: z.string().optional().or(z.literal('')),
  playlistId: z.string().optional().or(z.literal('')),
});

export type SubmitVideoFormValues = z.infer<typeof submitVideoSchema>;
