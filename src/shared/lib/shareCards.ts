export const cardFormats = {
  square: { width: 1080, height: 1080, ratio: '1:1' },
  story: { width: 1080, height: 1920, ratio: '9:16' },
  landscape: { width: 1200, height: 630, ratio: '1.91:1' },
} as const;
export type CardFormat = keyof typeof cardFormats;
export interface ShareCardData {
  title: string;
  description?: string;
  image?: string;
  timestamp?: number;
}
const ink = '#101011';
const lime = '#efff00';
const white = '#f8f8f5';

export function containArtwork(sourceWidth: number, sourceHeight: number, width: number, height: number) {
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  return { width: sourceWidth * scale, height: sourceHeight * scale, x: (width - sourceWidth * scale) / 2, y: (height - sourceHeight * scale) / 2 };
}

export function wrapCardText(value: string, fits: (line: string) => boolean, maxLines: number): string[] {
  const clean = value.trim().replace(/\s+/g, ' ');
  if (!clean || maxLines < 1) return [];
  const lines: string[] = [];
  let line = '';
  for (const word of clean.split(' ')) {
    if (fits(line ? line + ' ' + word : word)) {
      line = line ? line + ' ' + word : word;
      continue;
    }
    if (line) { lines.push(line); line = ''; }
    for (const char of Array.from(word)) {
      if (line && !fits(line + char)) { lines.push(line); line = ''; }
      line += char;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const result = lines.slice(0, maxLines);
  const last = Array.from(result[maxLines - 1]);
  while (last.length && !fits(last.join('') + '…')) last.pop();
  result[maxLines - 1] = last.join('').trimEnd() + '…';
  return result;
}

export function cardTimestamp(seconds?: number) {
  if (!seconds || !Number.isFinite(seconds) || seconds < 1) return '';
  const n = Math.floor(seconds);
  const h = Math.floor(n / 3600);
  const m = Math.floor(n % 3600 / 60);
  const s = String(n % 60).padStart(2, '0');
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s;
}

// No image proxy, credentials, or persistent upload. A blocked CORS source
// simply produces the complete branded card without external artwork.
function loadArtwork(src?: string): Promise<HTMLImageElement | null> {
  if (!src?.trim()) return Promise.resolve(null);
  let url: URL;
  try {
    url = new URL(src, window.location.origin);
    if (url.protocol !== 'https:' || url.username || url.password) return Promise.resolve(null);
  } catch { return Promise.resolve(null); }
  return new Promise(resolve => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    const finish = (result: HTMLImageElement | null) => {
      window.clearTimeout(timeout);
      image.onload = null;
      image.onerror = null;
      resolve(result);
    };
    const timeout = window.setTimeout(() => { finish(null); image.removeAttribute('src'); }, 2500);
    image.onload = () => finish(image.naturalWidth && image.naturalHeight ? image : null);
    image.onerror = () => finish(null);
    image.src = url.href;
  });
}

function drawCard(canvas: HTMLCanvasElement, data: ShareCardData, format: CardFormat, image: HTMLImageElement | null) {
  const { width: w, height: h } = cardFormats[format];
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const landscape = format === 'landscape';
  const story = format === 'story';
  const margin = landscape ? 56 : 80;
  const top = story ? 210 : margin;
  const footer = h - (story ? 240 : margin);
  ctx.fillStyle = ink; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = lime; ctx.fillRect(0, 0, w, 14);
  ctx.strokeStyle = lime; ctx.lineWidth = 3;
  ctx.strokeRect(margin, top, 62, 62);
  ctx.font = 'bold 36px system-ui, sans-serif'; ctx.textBaseline = 'middle';
  ctx.textAlign = 'center'; ctx.fillText('O2', margin + 31, top + 32);
  ctx.textAlign = 'left'; ctx.fillStyle = white;
  ctx.font = 'bold 42px system-ui, sans-serif'; ctx.fillText('Tube O2', margin + 82, top + 31);
  const imageX = landscape ? 730 : margin;
  const imageY = landscape ? 152 : top + 125;
  const imageW = landscape ? w - margin - imageX : w - margin * 2;
  const imageH = landscape ? 306 : story ? 780 : 480;
  ctx.fillStyle = '#242426'; ctx.fillRect(imageX, imageY, imageW, imageH);
  if (image) {
    const fit = containArtwork(image.naturalWidth, image.naturalHeight, imageW, imageH);
    ctx.drawImage(image, imageX + fit.x, imageY + fit.y, fit.width, fit.height);
  } else {
    ctx.fillStyle = lime;
    const cx = imageX + imageW / 2, cy = imageY + imageH / 2, size = Math.min(imageW, imageH) * .22;
    ctx.beginPath(); ctx.moveTo(cx - size * .5, cy - size); ctx.lineTo(cx + size, cy); ctx.lineTo(cx - size * .5, cy + size); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#555557'; ctx.lineWidth = 2; ctx.strokeRect(imageX, imageY, imageW, imageH);
  const time = cardTimestamp(data.timestamp);
  if (time) {
    ctx.font = 'bold 30px system-ui, sans-serif';
    const labelWidth = ctx.measureText(time).width + 36;
    ctx.fillStyle = lime; ctx.fillRect(imageX + 16, imageY + imageH - 58, labelWidth, 42);
    ctx.fillStyle = ink; ctx.fillText(time, imageX + 34, imageY + imageH - 37);
  }
  const textWidth = landscape ? imageX - margin - 40 : w - 2 * margin;
  const textTop = landscape ? 156 : imageY + imageH + 55;
  const titleSize = landscape ? 54 : story ? 72 : 54;
  const titleLines = landscape ? 4 : story ? 4 : 3;
  ctx.font = 'bold ' + titleSize + 'px system-ui, sans-serif';
  ctx.textBaseline = 'top'; ctx.fillStyle = white;
  const lines = wrapCardText(data.title.slice(0, 1000), line => ctx.measureText(line).width <= textWidth, titleLines);
  const lineHeight = titleSize * 1.12;
  lines.forEach((line, i) => ctx.fillText(line, margin, textTop + i * lineHeight));
  const descTop = textTop + lines.length * lineHeight + 20;
  const descSize = landscape ? 27 : 32;
  const descHeight = descSize * 1.35;
  const descLines = Math.max(0, Math.min(3, Math.floor((footer - 34 - descTop) / descHeight)));
  ctx.font = descSize + 'px system-ui, sans-serif'; ctx.fillStyle = '#bdbdbf';
  wrapCardText((data.description || '').slice(0, 1000), line => ctx.measureText(line).width <= textWidth, descLines)
    .forEach((line, i) => ctx.fillText(line, margin, descTop + i * descHeight));
  ctx.fillStyle = lime; ctx.fillRect(margin, footer - 14, w - 2 * margin, 3);
  ctx.font = 'bold 34px system-ui, sans-serif'; ctx.fillText('open2.tech', margin, footer);
}

export async function renderShareCard(data: ShareCardData, format: CardFormat): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const artwork = await loadArtwork(data.image);
  const encode = () => new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png');
  });
  try {
    drawCard(canvas, data, format, artwork);
    return await encode();
  } catch {
    // Even a source that loads but taints the canvas must not break export.
    drawCard(canvas, data, format, null);
    return await encode();
  }
}

export function saveShareCard(blob: Blob, format: CardFormat) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'tube-o2-' + format + '.png';
  document.body.appendChild(link);
  try { link.click(); } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
