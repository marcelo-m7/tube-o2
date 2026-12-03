const origin = 'https://open2.tech';
export const sharePreviewImage = origin + '/social-preview-replay.png';

export function shareUrl(path: string, seconds = 0): string {
  const url = new URL(path, origin);
  if (url.origin !== origin || url.username || url.password) throw new Error('Invalid share route');
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (key !== 'view' && key !== 'program') url.searchParams.delete(key);
  }
  if (/^\/videos\/[^/]+\/?$/.test(url.pathname) && Number.isFinite(seconds) && seconds >= 1 && seconds < 10000000) {
    url.searchParams.set('t', String(Math.floor(seconds)));
  }
  return url.href;
}

export function whatsappShareUrl(title: string, url: string): string {
  return 'https://wa.me/?text=' + encodeURIComponent(title + '\n' + url);
}

export function shareImage(value?: string): string {
  try {
    if (!value?.trim()) return sharePreviewImage;
    const url = new URL(value, origin);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : sharePreviewImage;
  } catch { return sharePreviewImage; }
}
