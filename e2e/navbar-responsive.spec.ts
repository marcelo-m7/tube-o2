import { expect, test, type Locator, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const screenshotDir = 'test-results/navbar-responsive';

const viewports = [
  { name: 'mobile-narrow', width: 320, height: 640 },
  { name: 'mobile-small', width: 375, height: 812 },
  { name: 'mobile-common', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop-small', width: 1024, height: 768 },
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'desktop-wide', width: 1440, height: 900 },
];

const desktopBreakpoint = 1280;
const desktopPrimaryLinks = [/^home$/i, /^videos$/i, /^collections$/i, /^tv tube$/i, /^community$/i];
const mobilePrimaryLinks = [/^videos$/i, /^collections$/i, /^tv tube$/i, /^imports$/i, /^facodi$/i, /^curation$/i, /^community$/i];

async function preparePage(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng', 'en');
    sessionStorage.setItem('o2-splash-seen', 'true');
  });

  await page.goto('/');
  await page.waitForLoadState('domcontentloaded');
}

async function assertNoHorizontalOverflow(page: Page) {
  const metrics = await page.evaluate(() => {
    const root = document.documentElement;
    return {
      clientWidth: root.clientWidth,
      scrollWidth: Math.max(root.scrollWidth, document.body.scrollWidth),
    };
  });

  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

async function assertHeaderItemsFit(page: Page) {
  const result = await page.evaluate(() => {
    const header = document.querySelector('header');
    const logo = header?.querySelector('a[href="/"]');

    if (!header || !logo) {
      return { missingHeader: true, cutOff: [], overlapsLogo: [] };
    }

    const viewportWidth = document.documentElement.clientWidth;
    const logoRect = logo.getBoundingClientRect();
    const visibleElements = Array.from(header.querySelectorAll<HTMLElement>('a, button, [role="combobox"]')).filter((element) => {
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    });

    const intersectsLogo = (rect: DOMRect) => (
      rect.left < logoRect.right &&
      rect.right > logoRect.left &&
      rect.top < logoRect.bottom &&
      rect.bottom > logoRect.top
    );

    return {
      missingHeader: false,
      cutOff: visibleElements
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.left < -1 || rect.right > viewportWidth + 1;
        })
        .map((element) => element.getAttribute('aria-label') || element.textContent?.trim() || element.tagName),
      overlapsLogo: visibleElements
        .filter((element) => element !== logo && !logo.contains(element) && !element.contains(logo))
        .filter((element) => intersectsLogo(element.getBoundingClientRect()))
        .map((element) => element.getAttribute('aria-label') || element.textContent?.trim() || element.tagName),
    };
  });

  expect(result.missingHeader).toBe(false);
  expect(result.cutOff).toEqual([]);
  expect(result.overlapsLogo).toEqual([]);
}

async function openMobileMenu(page: Page) {
  const menuButton = page.locator('header').getByRole('button', { name: /toggle menu/i });
  await expect(menuButton).toBeVisible();
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  await menuButton.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

async function assertFocusStaysInsideDialog(page: Page, dialog: Locator) {
  await expect.poll(async () => dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Tab');
  await expect.poll(async () => dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
}

test.beforeAll(() => {
  mkdirSync(screenshotDir, { recursive: true });
});

test.describe('responsive top navigation', () => {
  for (const viewport of viewports) {
    test(`keeps the navbar stable at ${viewport.name} (${viewport.width}x${viewport.height})`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await preparePage(page);

      await expect(page.getByRole('link', { name: /tube o2.*home/i }).first()).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertHeaderItemsFit(page);
      const skip = page.getByRole('link', {name:'Skip to content'});
      await skip.focus();
      await expect(skip).toBeVisible();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('main')).toBeFocused();

      const header = page.locator('header');

      if (viewport.width >= desktopBreakpoint) {
        await page.screenshot({ path: `${screenshotDir}/${viewport.name}.png`, fullPage: false });

        await expect(header.getByRole('navigation', { name: /navigation/i })).toBeVisible();
        await expect(header.getByRole('button', { name: /toggle menu/i })).toHaveCount(0);
        await expect(header.getByRole('button', { name: /submit video/i })).toBeVisible();
        await expect(header.getByRole('button', { name: /login/i })).toBeVisible();
        await expect(header.getByRole('combobox', { name: /language/i })).toBeVisible();
        await expect(header.getByRole('button', { name: /switch to (dark|light) mode/i })).toBeVisible();

        const desktopNavigation = header.getByRole('navigation', { name: /navigation/i });
        for (const linkName of desktopPrimaryLinks) {
          await expect(desktopNavigation.getByRole('link', { name: linkName })).toBeVisible();
        }

        const projectMenuButton = header.getByRole('button', { name: /project/i });
        await expect(projectMenuButton).toBeVisible();
        await projectMenuButton.click();
        const menu = page.getByRole('menu');
        await expect(menu.getByRole('menuitem', {name:/curation/i})).toBeVisible();
        await expect(menu.getByRole('menuitem', {name:/imports/i})).toBeVisible();
        await expect(menu.getByRole('menuitem', {name:/facodi/i})).toBeVisible();
        await page.keyboard.press('Escape');

        return;
      }

      await page.screenshot({ path: `${screenshotDir}/${viewport.name}-closed.png`, fullPage: false });
      await expect(header.getByRole('navigation', { name: /navigation/i })).toBeHidden();
      const tabBar = page.getByRole('navigation', { name: 'Quick navigation' });
      await expect(tabBar.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
      await expect(tabBar.getByRole('link', { name: 'Favorites' })).toBeVisible();
      await expect(tabBar.getByRole('link', { name: 'TV Tube' })).toBeInViewport();

      let dialog = await openMobileMenu(page);
      await assertFocusStaysInsideDialog(page, dialog);
      await page.screenshot({ path: `${screenshotDir}/${viewport.name}-open.png`, fullPage: false });

      for (const linkName of [/^home$/i, ...mobilePrimaryLinks]) {
        await expect(dialog.getByRole('link', { name: linkName }).first()).toBeVisible();
      }
      await expect(dialog.getByRole('button', { name: /submit video/i }).first()).toBeVisible();
      await expect(dialog.getByRole('button', { name: /login/i }).first()).toBeVisible();
      await expect(dialog.getByRole('combobox', { name: /language/i }).first()).toBeVisible();
      await expect(dialog.getByRole('button', { name: /switch to (dark|light) mode/i }).first()).toBeVisible();
      await assertNoHorizontalOverflow(page);

      if (viewport.width > 430) {
        await page.mouse.click(8, 8);
      } else {
        await page.keyboard.press('Escape');
      }
      await expect(page.getByRole('dialog')).toBeHidden();

      dialog = await openMobileMenu(page);
      await dialog.getByRole('link', { name: /^videos$/i }).click();
      await expect(page).toHaveURL(/\/videos/);
      await expect(page.getByRole('dialog')).toBeHidden();
      await assertNoHorizontalOverflow(page);
    });
  }
});

test.describe('authenticated top navigation', () => {
  const storageState = process.env.PLAYWRIGHT_AUTH_STORAGE;

  test.use(storageState ? { storageState } : {});

  test('keeps profile actions available when an authenticated storage state is supplied', async ({ page }) => {
    test.skip(!storageState, 'Set PLAYWRIGHT_AUTH_STORAGE to a Playwright storageState JSON file for authenticated navbar coverage.');

    await page.setViewportSize({ width: 390, height: 844 });
    await preparePage(page);

    const dialog = await openMobileMenu(page);
    await expect(dialog.getByRole('link', { name: /my profile/i })).toBeVisible();
    await expect(dialog.getByRole('link', { name: /messages/i })).toBeVisible();
    await expect(dialog.getByRole('link', { name: /notifications/i })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /logout/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });
});

test('opens global discovery from the header and keyboard without losing the search term', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await preparePage(page);
  const trigger = page.getByRole('button', { name: 'Search Tube O2' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Search Tube O2' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('combobox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Control+k');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('combobox').fill('Café & cinema');
  await dialog.getByRole('option', { name: 'Search films' }).click();
  await expect(page).toHaveURL(/\/tv-tube\?/);
  expect(new URL(page.url()).searchParams.get('view')).toBe('films');
  expect(new URL(page.url()).searchParams.get('q')).toBe('Café & cinema');
  await expect(dialog).toBeHidden();
  await assertNoHorizontalOverflow(page);
});

test('shares time-based discovery filters and sends them to the catalog API', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('i18nextLng', 'en'));
  await page.route('**/rest/v1/v_video_exhibition?*', route => route.fulfill({ json: [] }));
  await page.goto('/videos');
  const duration = page.getByRole('region', { name: 'How much time do you have?' });
  const request = page.waitForRequest(req => new URL(req.url()).searchParams.getAll('duration_seconds').includes('lte.900'));
  await duration.getByRole('button', { name: 'Up to 15 min' }).click();
  await request;
  await expect(page).toHaveURL(/[?&]duration=15/);
  await expect(duration.getByRole('button', { name: 'Up to 15 min' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(duration.getByRole('button', { name: 'Up to 15 min' })).toHaveAttribute('aria-pressed', 'true');
  await duration.getByRole('button', { name: 'Any duration' }).click();
  await expect(page).not.toHaveURL(/[?&]duration=/);
  await expect(duration.getByRole('button', { name: 'Any duration' })).toHaveAttribute('aria-pressed', 'true');
  await assertNoHorizontalOverflow(page);
});

test('home time budgets link to the shareable video catalog without mobile overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await preparePage(page);
  const region = page.getByRole('region', { name: 'How much time do you have?' });
  await expect(region.getByRole('link', { name: 'Up to 5 min' })).toHaveAttribute('href', '/videos?duration=5');
  await assertNoHorizontalOverflow(page);
  await region.getByRole('link', { name: 'Up to 5 min' }).click();
  await expect(page).toHaveURL(/[?&]duration=5/);
  await expect(page.getByRole('button', { name: 'Up to 5 min' })).toHaveAttribute('aria-pressed', 'true');
});

for (const viewport of [{width:320,height:640},{width:1440,height:900}]) {
  test(`reserves homepage billboard geometry during delayed catalog loading (${viewport.width}px)`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({reducedMotion:'reduce'});
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const title = 'A long editorial video title about culture, television and discoveries from the archive';
    await page.route('**/rest/v1/v_home_exhibition?*', async route => {
      await pending;
      await route.fulfill({json:{categories:[],hero_videos:[{
        id:'00000000-0000-4000-8000-000000000001',slug:'editorial-video',youtube_id:'abc123DEF45',
        title,summary:'A detailed editorial description of a cultural discovery with enough words to fill several lines on mobile.',
        channel_name:'Archive',category_slug:'cultura',thumbnail_url:'/placeholder.svg',
      }]}});
    });
    await page.route('**/rest/v1/v_video_exhibition?*', route => route.fulfill({json:[]}));
    try {
      await preparePage(page);
      const feature = page.locator('[data-lab-region="home-feature"]');
      await expect(feature).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const before = await feature.boundingBox();
      release();
      await expect(feature.getByRole('heading',{level:1})).toHaveText(title);
      const after = await feature.boundingBox();
      expect(before).not.toBeNull();
      expect(after).not.toBeNull();
      expect(Math.abs(after!.height-before!.height)).toBeLessThanOrEqual(2);
      await assertNoHorizontalOverflow(page);
    } finally { release(); }
  });
}

test('mobile menu hands off: search commands load on demand and keyboard focus is restored', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: () => void;
  let requested = false;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route(/(?:\/assets\/GlobalSearchCommands-[^/]+\.js|\/src\/components\/layout\/GlobalSearchCommands\.tsx)(?:\?.*)?$/, async route => {
    requested = true;
    await gate;
    await route.continue();
  });
  try {
    await preparePage(page);
    const trigger = page.getByRole('button', { name: 'Search Tube O2' });
    await expect(trigger).toBeVisible();
    expect(requested).toBe(false);
    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog', { name: 'Search Tube O2' });
    await expect(dialog).toBeVisible();
    await expect.poll(() => requested).toBe(true);
    await expect(dialog.getByRole('status')).toBeFocused();
    release();
    await expect(dialog.getByRole('combobox')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(dialog.getByRole('combobox')).toBeFocused();
    await dialog.getByRole('combobox').fill('Cinema');
    await dialog.getByRole('option', { name: 'Search films' }).click();
    await expect(page).toHaveURL(/\/tv-tube\?/);
    expect(new URL(page.url()).searchParams.get('q')).toBe('Cinema');
  } finally { release(); }
});

test('mobile menu hands off: a failed search module keeps public navigation available', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(/(?:\/assets\/GlobalSearchCommands-[^/]+\.js|\/src\/components\/layout\/GlobalSearchCommands\.tsx)(?:\?.*)?$/, route => route.abort());
  await preparePage(page);
  await page.getByRole('button', { name: 'Search Tube O2' }).click();
  const dialog = page.getByRole('dialog', { name: 'Search Tube O2' });
  await expect(dialog.getByText('Search could not be loaded. Try again or open a section below.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Try again' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Videos', exact: true }).click();
  await expect(page).toHaveURL(/\/videos$/);
  await expect(page.getByRole('main')).toBeVisible();
  await expect(dialog).toBeHidden();
});

test('mobile menu hands off to global search without stacked dialogs', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await preparePage(page);
  const menu = await openMobileMenu(page);
  await expect(menu.getByRole('button', { name: 'Close menu' })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Submit Video', exact: true })).toHaveCount(1);
  await menu.getByRole('button', { name: 'Search Tube O2' }).click();
  const search = page.getByRole('dialog', { name: 'Search Tube O2' });
  await expect(search).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(search.getByRole('combobox')).toBeFocused();
  await search.getByRole('combobox').fill('Nostalgia');
  await search.getByRole('option', {name:'Search shows'}).click();
  await expect(page).toHaveURL(/\/tv-tube\?/);
  expect(new URL(page.url()).searchParams.get('q')).toBe('Nostalgia');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await assertNoHorizontalOverflow(page);
  await expect(page.getByRole('navigation', {name:'Quick navigation'}).getByRole('link', {name:'TV Tube'})).toHaveAttribute('aria-current','page');
  await openMobileMenu(page);
  await page.setViewportSize({width:1440,height:900});
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('keyboard focus and reduced motion on shared controls', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng','en');
    localStorage.setItem('theme','light');
    sessionStorage.setItem('o2-splash-seen','true');
  });
  await page.goto('/contact');
  const main = page.getByRole('main');
  const input = main.locator('input:not([type="hidden"])').first();
  await expect(input).toBeVisible();
  await input.focus();
  // Keyboard navigation ensures :focus-visible matches even after pointer input.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(input).toBeFocused();
  const focus = await input.evaluate(node => {
    const s = getComputedStyle(node);
    return {visible:node.matches(':focus-visible'), shadow:s.boxShadow, duration:parseFloat(s.transitionDuration)};
  });
  expect(focus.visible).toBe(true);
  expect(focus.shadow).not.toBe('none');
  expect(focus.duration).toBeLessThanOrEqual(0.001);
  await assertNoHorizontalOverflow(page);
});

test('network loss and recovery preserve the contact draft without reloading', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('i18nextLng', 'en'));
  await page.goto('/contact');
  const message = page.getByLabel(/^Message/);
  await message.fill('A draft that must survive a network interruption.');
  const url = page.url();
  const context = page.context();
  try {
    await context.setOffline(true);
    await expect(page.getByText("You're offline", { exact: true })).toBeVisible();
    await expect(message).toHaveValue('A draft that must survive a network interruption.');
    await context.setOffline(false);
    await expect(page.getByText('Network connection restored', { exact: true })).toBeVisible();
    await expect(message).toHaveValue('A draft that must survive a network interruption.');
    await expect(page).toHaveURL(url);
    await assertNoHorizontalOverflow(page);
  } finally {
    await context.setOffline(false);
  }
});

for (const viewport of [{width:390,height:844},{width:844,height:390}]) {
  test(`keyboard focus and reduced motion: navigation respects simulated safe areas (${viewport.width}px)`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.addInitScript(() => {
      localStorage.setItem('i18nextLng','en');
      sessionStorage.setItem('o2-splash-seen','true');
    });
    await page.goto('/contact');
    await expect(page.getByRole('main')).toBeVisible();
    await page.addStyleTag({content:':root { --o2-safe-top: 32px; --o2-safe-right: 28px; --o2-safe-bottom: 20px; --o2-safe-left: 24px; }'});
    const header = page.locator('header');
    const trigger = header.getByRole('button',{name:'Toggle menu'});
    const bounds = await trigger.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.y).toBeGreaterThanOrEqual(32);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width - 28);
    const main = await page.getByRole('main').boundingBox();
    expect(main!.x).toBeGreaterThanOrEqual(24);
    expect(main!.x + main!.width).toBeLessThanOrEqual(viewport.width - 28);
    const tabs = page.getByRole('navigation',{name:'Quick navigation'});
    await expect(tabs).toHaveCSS('padding-bottom','20px');
    await expect(tabs).toHaveCSS('padding-left','24px');
    await expect(tabs).toHaveCSS('padding-right','28px');
    const menu = await openMobileMenu(page);
    const drawer = await menu.boundingBox();
    expect(drawer!.y).toBeGreaterThanOrEqual(31);
    expect(drawer!.x + drawer!.width).toBeLessThanOrEqual(viewport.width - 27);
    expect(drawer!.y + drawer!.height).toBeLessThanOrEqual(viewport.height - 19);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await header.getByRole('button',{name:'Search Tube O2'}).click();
    const search = page.getByRole('dialog',{name:'Search Tube O2'});
    await expect(search.getByRole('combobox')).toBeFocused();
    const dialog = await search.boundingBox();
    expect(dialog!.x).toBeGreaterThanOrEqual(24);
    expect(dialog!.x + dialog!.width).toBeLessThanOrEqual(viewport.width - 28);
    expect(dialog!.y).toBeGreaterThanOrEqual(32);
    expect(dialog!.y + dialog!.height).toBeLessThanOrEqual(viewport.height - 20);
    await assertNoHorizontalOverflow(page);
  });
}

test('keyboard focus and deliberate pointer intent load only the chosen public route', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng','en');
    sessionStorage.setItem('o2-splash-seen','true');
    Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:false,effectiveType:'4g'}});
  });
  const requests: string[] = [];
  const isVideoPage = /(?:\/assets\/Videos-[^/]+\.js|\/src\/pages\/Videos\.tsx)(?:\?.*)?$/;
  const isTvPage = /(?:\/assets\/TvTube-[^/]+\.js|\/src\/pages\/TvTube\.tsx)(?:\?.*)?$/;
  page.on('request', request => {
    if(isVideoPage.test(request.url())) requests.push('videos');
    if(isTvPage.test(request.url())) requests.push('tv');
  });
  await page.goto('/contact');
  const nav = page.locator('header').getByRole('navigation', {name:'Navigation'});
  const videos = nav.getByRole('link',{name:'Videos',exact:true});
  await expect(videos).toBeVisible();
  expect(requests).toEqual([]);
  await videos.hover();
  await expect.poll(() => requests).toEqual(['videos']);
  await expect(page).toHaveURL(/\/contact$/);
  await page.mouse.move(0,0);
  await videos.hover();
  await videos.click();
  await expect(page).toHaveURL(/\/videos$/);
  await expect(page.getByRole('main')).toBeVisible();
  expect(requests.filter(value=>value==='videos')).toHaveLength(1);
  expect(requests).not.toContain('tv');
});

test('keyboard focus and Save-Data policy avoid speculative downloads until allowed', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng','en');
    sessionStorage.setItem('o2-splash-seen','true');
    Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'4g'}});
  });
  const requests: string[] = [];
  const isTvPage = /(?:\/assets\/TvTube-[^/]+\.js|\/src\/pages\/TvTube\.tsx)(?:\?.*)?$/;
  page.on('request', request => { if(isTvPage.test(request.url())) requests.push(request.url()); });
  await page.goto('/contact');
  const nav = page.locator('header').getByRole('navigation', {name:'Navigation'});
  const tv = nav.getByRole('link',{name:'TV Tube',exact:true});
  await expect(tv).toBeVisible();
  expect(requests).toEqual([]);
  await tv.hover();
  // Observe longer than the 150ms deliberate-hover gate, under Save-Data.
  await page.waitForTimeout(250);
  expect(requests).toEqual([]);
  await page.mouse.move(0,0);
  await page.evaluate(() => {
    Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:false,effectiveType:'4g'}});
  });
  await tv.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(tv).toBeFocused();
  await expect.poll(() => requests.length).toBe(1);
  await expect(page).toHaveURL(/\/contact$/);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/tv-tube$/);
  await expect(page.getByRole('main')).toBeVisible();
  expect(requests).toHaveLength(1);
});

test('keyboard focus and reduced motion: shared loading and button feedback remain bounded', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng','en');
    sessionStorage.setItem('o2-splash-seen','true');
  });
  // Use the real loading shell; delay catalog requests only within the isolated test.
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/rest/v1/**', async route => { await gate; await route.fulfill({json:[]}); });
  try {
    await page.goto('/videos', {waitUntil:'domcontentloaded'});
    const skeleton = page.locator('.o2-skeleton').first();
    await expect(skeleton).toBeVisible();
    const motion = await skeleton.evaluate(node => {
      const s = getComputedStyle(node);
      return {duration:s.animationDuration, iterations:s.animationIterationCount, name:s.animationName};
    });
    expect(motion.name).toBe('o2SkeletonPulse');
    expect(motion.duration).toBe('2s');
    expect(motion.iterations).toBe('2');
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(skeleton).toHaveCSS('animation-name','none');
  } finally { release(); }
  await page.goto('/contact');
  const trigger = page.getByRole('button',{name:'Search Tube O2'});
  await expect(trigger).toBeVisible();
  const box = await trigger.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  try {
    await expect(trigger).toHaveCSS('filter','brightness(0.95)');
    const pressed = await trigger.boundingBox();
    expect(pressed).toEqual(box);
  } finally {
    await page.mouse.up();
  }
});
