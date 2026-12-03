import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('previews the three real PNG sizes and downloads the exact displayed card', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng', 'en');
    sessionStorage.setItem('o2-splash-seen', 'true');
  });
  await page.route('**/rest/v1/v_playlist_exhibition?*', route => route.fulfill({ json: [] }));
  await page.goto('/tv-tube');
  const nav = page.getByRole('navigation', { name: 'TV Tube', exact: true });
  await nav.getByRole('button', { name: 'Share', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'O2 Share Studio' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Preview card', exact: true }).click();
  const preview = dialog.getByRole('img', { name: 'Share card for TV Tube' });
  for (const [label, width, height] of [['Story',1080,1920], ['Square',1080,1080], ['Landscape',1200,630]] as const) {
    await dialog.getByRole('button', { name: new RegExp('^' + label) }).click();
    await expect.poll(() => preview.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([width,height]);
  }
  const bytes = await preview.evaluate(async (img: HTMLImageElement) =>
    Array.from(new Uint8Array(await (await fetch(img.src)).arrayBuffer())));
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Export PNG', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('tube-o2-landscape.png');
  expect(await readFile(await download.path())).toEqual(Buffer.from(bytes));
  expect(await dialog.evaluate(node => node.scrollWidth)).toBeLessThanOrEqual(await dialog.evaluate(node => node.clientWidth) + 1);
});
