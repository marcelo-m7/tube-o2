import { chromium, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

// Serve the actual generated Workbox build; only the test worker's bytes change.
// Bind to loopback and use a separate ephemeral origin, never a production site.
const dist = resolve('dist');
const original = readFileSync(join(dist, 'sw.js'), 'utf8');
let revision = 'one';
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/sw.js') {
      const probe = '\nself.addEventListener("message", e => { if(e.data === "o2-test-revision") e.ports[0]?.postMessage(' + JSON.stringify(revision) + '); });\n';
      return new Response(original + probe, { headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store' } });
    }
    const target = resolve(dist, '.' + path);
    if (target !== dist && !target.startsWith(dist + sep)) return new Response(null, { status: 404 });
    const file = Bun.file(target === dist ? join(dist, 'index.html') : target);
    if (await file.exists()) return new Response(file);
    if (request.headers.get('accept')?.includes('text/html')) return new Response(Bun.file(join(dist, 'index.html')));
    return new Response(null, { status: 404 });
  },
});
const origin = 'http://127.0.0.1:' + server.port;
let browser;

async function controllerRevision(page) {
  return page.evaluate(async () => {
    const controller = navigator.serviceWorker.controller;
    if (!controller) return null;
    const channel = new MessageChannel();
    return new Promise(resolve => {
      const timer = setTimeout(() => { channel.port1.close(); resolve(null); }, 2000);
      channel.port1.onmessage = event => {
        clearTimeout(timer);
        channel.port1.close();
        resolve(event.data);
      };
      controller.postMessage('o2-test-revision', [channel.port2]);
    });
  });
}

try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ serviceWorkers: 'allow', viewport: { width: 390, height: 844 } });
  // This scenario needs no API traffic or credentials. Keep service worker assets local.
  await context.route(/^https?:\/\//, route => new URL(route.request().url()).origin === origin
    ? route.continue()
    : route.abort());
  await context.addInitScript(() => localStorage.setItem('i18nextLng', 'en'));

  async function openContact() {
    const page = await context.newPage();
    await page.goto(origin + '/contact', { waitUntil: 'domcontentloaded' });
    await expect(page.getByLabel(/^Message/)).toBeVisible({ timeout: 20000 });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, {}, { timeout: 45000 });
    return page;
  }

  const first = await openContact();
  expect(await controllerRevision(first)).toBe('one');
  const second = await openContact();
  expect(await controllerRevision(second)).toBe('one');
  await first.getByLabel(/^Message/).fill('First unsaved draft');
  await second.getByLabel(/^Message/).fill('Second unsaved draft');
  await expect(first.getByText('New version ready', { exact: true })).toHaveCount(0);

  revision = 'two';
  await first.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    await registration.update();
  });
  await first.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state === 'installed', {}, { timeout: 45000 });
  await expect(first.getByText('New version ready', { exact: true })).toBeVisible({ timeout: 10000 });
  await expect(second.getByText('New version ready', { exact: true })).toBeVisible({ timeout: 10000 });
  expect(await controllerRevision(first)).toBe('one');
  expect(await controllerRevision(second)).toBe('one');
  await expect(first.getByLabel(/^Message/)).toHaveValue('First unsaved draft');
  await expect(second.getByLabel(/^Message/)).toHaveValue('Second unsaved draft');

  await first.close();
  expect(await controllerRevision(second)).toBe('one');
  await expect(second.getByLabel(/^Message/)).toHaveValue('Second unsaved draft');
  await second.close();

  // Allow the browser to activate the waiting worker after the last client closes.
  // Close each probe before retrying so it cannot keep the old version alive.
  await expect.poll(async () => {
    const probe = await openContact();
    try { return await controllerRevision(probe); }
    finally { await probe.close(); }
  }, { timeout: 45000, intervals: [500, 1000, 2000] }).toBe('two');
  console.log('PWA update lifecycle: waiting, two preserved drafts, and natural activation passed');
  await context.close();
} finally {
  await browser?.close();
  server.stop(true);
}
