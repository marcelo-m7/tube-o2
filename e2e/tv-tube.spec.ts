import { expect, test } from '@playwright/test';

const series = 'Café com histórias';
const seasons = [1, 2, 3].map(season => ({
  id: `00000000-0000-4000-8000-00000000000${season}`,
  name: `${series} — Temporada ${season}`,
  description: 'Conversas do arquivo da televisão.',
  metadata: { section: 'tv-tube', series, season, editorial_priority: 1 },
  is_public: true,
  is_ordered: false,
  course_code: null,
  unit_code: null,
  video_count: 2,
}));

test('keeps TV search shareable and opens the program from the mobile shelf', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng', 'en');
    sessionStorage.setItem('o2-splash-seen', 'true');
  });
  await page.route('**/rest/v1/v_playlist_exhibition?*', route => route.fulfill({ json: seasons }));

  await page.goto('/tv-tube');
  const tabs = page.getByRole('navigation', { name: 'Quick navigation' });
  await expect(tabs.getByRole('link', { name: 'TV Tube' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seasons[0].name);

  const search = page.getByRole('searchbox');
  await search.fill('cafe');
  await expect(page.getByRole('heading', { name: 'Search results' })).toBeVisible();
  await expect(page).toHaveURL(/[?&]q=cafe/);
  await page.reload();
  await expect(search).toHaveValue('cafe');
  await search.fill('no matching program');
  await expect(page.getByText('No shows match your search.')).toBeVisible();
  await page.getByRole('button', { name: /clear search/i }).click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');

  const shelf = page.getByRole('region', { name: series });
  await shelf.getByRole('link', { name: /view show/i }).click();
  await expect(page).toHaveURL(/[?&]program=/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(series);
  await expect(page.getByRole('link', { name: seasons[2].name })).toHaveAttribute('href', `/playlists/${seasons[2].id}`);
  const metrics = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    renderedWidth: document.documentElement.scrollWidth,
  }));
  expect(metrics.renderedWidth).toBeLessThanOrEqual(metrics.width);
});

test('opens a standalone program directly and restores the picker with browser history', async ({ page }) => {
  const special = 'Zapping & Companhia';
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng', 'en');
    sessionStorage.setItem('o2-splash-seen', 'true');
  });
  await page.route('**/rest/v1/v_playlist_exhibition?*', route => route.fulfill({
    json: [...seasons, {
      ...seasons[0],
      id: '00000000-0000-4000-8000-000000000004',
      name: special,
      metadata: { section: 'tv-tube', series: special, editorial_priority: 2 },
    }],
  }));

  await page.goto('/tv-tube?q=cafe');
  const picker = page.getByRole('combobox', { name: 'Browse shows' });
  await picker.selectOption(special);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(special);
  await expect(picker).toHaveValue(special);
  expect(new URL(page.url()).searchParams.get('program')).toBe(special);
  expect(new URL(page.url()).searchParams.has('q')).toBe(false);

  await page.reload();
  await expect(picker).toHaveValue(special);
  await page.goBack();
  await expect(picker).toHaveValue('');
  await expect(page.getByRole('searchbox')).toHaveValue('cafe');
});


test('filters editorial genres with shareable URLs and restores the unfiltered catalog', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng', 'en');
    sessionStorage.setItem('o2-splash-seen', 'true');
  });
  const tagged = seasons.map((item, index) => ({ ...item, tags: index === 0 ? ['gastronomia', 'reality'] : ['comédia'] }));
  await page.route('**/rest/v1/v_playlist_exhibition?*', route => route.fulfill({ json: tagged }));
  await page.goto('/tv-tube');
  const food = page.getByRole('button', { name: /food & cooking/i });
  await food.click();
  await expect(page).toHaveURL(/[?&]genre=food/);
  await expect(food).toHaveAttribute('aria-pressed', 'true');
  const results = page.getByRole('heading', { name: 'Search results' });
  await expect(results).toBeVisible();
  await expect(page.getByRole('link', { name: seasons[1].name, exact: true })).toHaveCount(0);
  await page.reload();
  await expect(food).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('searchbox').fill('no match');
  await expect(page.getByText('No shows match your search.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page).not.toHaveURL(/[?&](genre|q)=/);
  await expect(page.getByRole('button', { name: 'All genres' })).toHaveAttribute('aria-pressed', 'true');
});
