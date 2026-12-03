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

test('uses the original TV thumbnail when a public cover cannot be loaded', async ({ page }) => {
  const cover = 'https://images.example/broken.webp';
  const thumbnail = 'https://images.example/original.svg';
  await page.addInitScript(() => sessionStorage.setItem('o2-splash-seen', 'true'));
  await page.route(cover, route => route.fulfill({ status: 404 }));
  await page.route(thumbnail, route => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150"><rect width="100" height="150" fill="navy"/></svg>',
  }));
  await page.route('**/rest/v1/v_playlist_exhibition?*', route => route.fulfill({
    json: [{ ...seasons[0], thumbnail_url: thumbnail, metadata: { ...seasons[0].metadata, tv_cover_url: cover } }],
  }));

  const attempt = page.waitForRequest(cover);
  await page.goto('/tv-tube');
  await attempt;
  const hero = page.locator('main img[fetchpriority="high"]');
  await expect(hero).toHaveAttribute('src', thumbnail);
  await expect.poll(() => hero.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(100);
});

test('opens the Films section and lists individual titles with their collection context', async ({ page }) => {
  const filmCollection = {
    ...seasons[0],
    id: '00000000-0000-4000-8000-000000000004',
    name: 'Clássicos do cinema',
    metadata: { section: 'tv-tube', format: 'cinema', collection_kind: 'feature_film_collection' },
  };
  const duplicateCollection = { ...filmCollection, id: '00000000-0000-4000-8000-000000000005' };
  const video = { id: 'video-1', slug: 'classico-1', title: 'Um Clássico', duration_seconds: 5400 };
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng', 'en');
    sessionStorage.setItem('o2-splash-seen', 'true');
  });
  await page.route('**/rest/v1/v_playlist_exhibition?*', route => route.fulfill({ json: [...seasons, filmCollection, duplicateCollection] }));
  await page.route('**/rest/v1/playlist_videos?*', route => route.fulfill({
    json: [filmCollection, duplicateCollection].map(({ id }) => ({ playlist_id: id, position: 0, video })),
  }));

  await page.goto('/tv-tube');
  const catalogue = page.getByRole('navigation', { name: 'TV Tube', exact: true });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seasons[0].name);
  await catalogue.getByRole('link', { name: 'Films', exact: true }).click();
  await expect(page).toHaveURL(/[?&]view=films/);
  await expect(catalogue.getByRole('link', { name: 'Films', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'Feature films' })).toBeVisible();
  const film = page.getByRole('link', { name: video.title });
  await expect(film).toHaveCount(1);
  await expect(film).toHaveAttribute('href', `/videos/classico-1?playlist=${filmCollection.id}`);
  const search = page.getByRole('searchbox', { name: 'Search films' });
  await search.fill('classico');
  await expect(film).toBeVisible();
  await page.reload();
  await expect(search).toHaveValue('classico');
  await search.fill('missing');
  await expect(page.getByText('No films match your search.')).toBeVisible();
  await catalogue.getByRole('link', { name: 'Shows', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(seasons[0].name);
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

test('film shelves advance automatically, offer a full grid and keep search still', async ({page}) => {
  const collection = {...seasons[0], id:'00000000-0000-4000-8000-000000000009',name:'Cinema archive',metadata:{section:'tv-tube',format:'cinema',collection_kind:'feature_film_collection'}};
  const videos = Array.from({length:18},(_,i)=>({id:'film-'+i,slug:'film-'+i,title:'Archive film '+String(i+1).padStart(2,'0'),duration_seconds:5400,thumbnail_url:'/placeholder.svg'}));
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.addInitScript(()=>{localStorage.setItem('i18nextLng','en');sessionStorage.setItem('o2-splash-seen','true');});
  await page.route('**/rest/v1/v_playlist_exhibition?*',route=>route.fulfill({json:[collection]}));
  await page.route('**/rest/v1/playlist_videos?*',route=>route.fulfill({json:videos.map((video,position)=>({playlist_id:collection.id,position,video}))}));
  await page.goto('/tv-tube?view=films');
  await expect(page.getByRole('heading',{level:1})).toHaveText('Films');
  await expect(page.getByRole('heading',{name:videos[0].title,level:2})).toBeVisible();
  const shelf=page.getByRole('region',{name:'Feature films',exact:true});
  await expect(shelf).toBeVisible();
  const carousel=shelf.locator('[aria-roledescription="carousel"]');
  await carousel.scrollIntoViewIfNeeded();
  await expect(carousel.getByRole('button',{name:'Pause automatic scrolling'})).toBeVisible();
  await expect(carousel.getByRole('link')).toHaveCount(16);
  const first=carousel.getByRole('link',{name:videos[0].title,exact:true});
  const initial=await first.evaluate(node=>node.getBoundingClientRect().left);
  await expect.poll(async()=>Math.abs(await first.evaluate(node=>node.getBoundingClientRect().left)-initial),{timeout:12000}).toBeGreaterThan(10);
  await carousel.getByRole('button',{name:'Pause automatic scrolling'}).click();
  await expect(carousel.getByRole('button',{name:'Resume automatic scrolling'})).toBeVisible();
  const expand=shelf.getByRole('button',{name:'View all'});
  await expand.click();
  await expect(shelf.getByRole('button',{name:'Back to carousel'})).toHaveAttribute('aria-expanded','true');
  await expect(shelf.getByRole('link')).toHaveCount(18);
  await expect(carousel).toHaveCount(0);
  await expect(shelf.getByRole('link',{name:videos[17].title})).toHaveAttribute('href','/videos/film-17?playlist='+collection.id);
  await shelf.getByRole('button',{name:'Back to carousel'}).click();
  await expect(carousel).toBeVisible();
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(carousel.getByRole('button',{name:'Pause automatic scrolling'})).toHaveCount(0);
  await page.getByRole('searchbox',{name:'Search films'}).fill('Archive film 18');
  await expect(shelf.getByRole('link')).toHaveCount(1);
  await expect(page.getByRole('heading',{name:videos[0].title,level:2})).toHaveCount(0);
  await expect(carousel).toHaveCount(0);
  await expect(page).toHaveURL(/[?&]q=Archive\+film\+18/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('resumes only current cinema titles from optional local history', async ({page})=>{
  const collection={...seasons[0],id:'00000000-0000-4000-8000-000000000009',name:'Cinema archive',metadata:{section:'tv-tube',format:'cinema',collection_kind:'feature_film_collection'}};
  const video={id:'00000000-0000-4000-8000-000000000010',slug:'archive-film',title:'Archive film',youtube_id:'abc123DEF45',duration_seconds:5400,thumbnail_url:'/placeholder.svg'};
  await page.setViewportSize({width:320,height:640});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(({video})=>{
    localStorage.setItem('i18nextLng','en');
    sessionStorage.setItem('o2-splash-seen','true');
    if (!localStorage.getItem('film-resume-fixture')) {
      const entry={id:video.id,youtubeId:video.youtube_id,title:'Old title',position:1122,duration:5400,updatedAt:Date.now()};
      localStorage.setItem('tube-o2.watch.history.v1:guest',JSON.stringify({enabled:true,entries:[entry,{...entry,id:'00000000-0000-4000-8000-000000000099'}]}));
      localStorage.setItem('film-resume-fixture','1');
    }
  },{video});
  await page.route('**/rest/v1/v_playlist_exhibition?*',route=>route.fulfill({json:[collection]}));
  await page.route('**/rest/v1/playlist_videos?*',route=>route.fulfill({json:[{playlist_id:collection.id,position:0,video}]}));
  await page.goto('/tv-tube?view=films');
  const resume=page.getByRole('region',{name:'Continue watching',exact:true});
  await expect(resume.getByRole('link')).toHaveCount(1);
  await expect(resume.getByRole('link')).toHaveAttribute('href','/videos/archive-film?playlist='+collection.id+'&t=1122');
  await expect(resume.getByRole('progressbar')).toHaveAttribute('value','1122');
  await page.getByRole('searchbox',{name:'Search films'}).fill('Archive');
  await expect(resume).toHaveCount(0);
  await page.getByRole('searchbox',{name:'Search films'}).fill('');
  await expect(resume).toBeVisible();
  await resume.getByRole('button',{name:'Remove from history: Archive film'}).click();
  await expect(resume).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Feature films'})).toBeVisible();
  await expect(resume).toHaveCount(0);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`keeps TV billboard and search geometry stable during delayed catalogue loading (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => localStorage.setItem('i18nextLng', 'en'));
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/rest/v1/v_playlist_exhibition?*', async route => {
      await pending;
      await route.fulfill({ json: seasons.map(item => ({ ...item, thumbnail_url: '/placeholder.svg' })) });
    });
    try {
      await page.goto('/tv-tube', { waitUntil: 'domcontentloaded' });
      const picker = page.getByRole('combobox', { name: 'Browse shows' });
      const search = page.getByRole('searchbox');
      const billboard = page.locator('[data-lab-region="tv-feature"]');
      await expect(picker).toBeDisabled();
      await expect(search).toBeVisible();
      const before = await Promise.all([billboard.boundingBox(), search.boundingBox()]);
      release();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(seasons[0].name);
      await expect(picker).toBeEnabled();
      const after = await Promise.all([billboard.boundingBox(), search.boundingBox()]);
      expect(before.every(Boolean) && after.every(Boolean)).toBe(true);
      expect(Math.abs(after[0]!.height - before[0]!.height)).toBeLessThanOrEqual(2);
      expect(Math.abs(after[1]!.y - before[1]!.y)).toBeLessThanOrEqual(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    } finally { release(); }
  });
}


test('bounds the initial show rails and keeps the full DiaTV directory searchable and progressively rendered', async ({ page }) => {
  const largeCatalog = Array.from({ length: 8 }, (_, group) =>
    Array.from({ length: 13 }, (_, index) => {
      const series = 'Archive ' + String(group + 1).padStart(2, '0');
      const season = index + 1;
      return {
        ...seasons[0],
        id: '00000000-0000-4000-8000-' + String(100 + group * 13 + index).padStart(12, '0'),
        name: series + ' — Season ' + season,
        metadata: { section: 'tv-tube', series, season, editorial_priority: group + 1 },
        tags: ['DiaTV'],
      };
    }),
  ).flat();
  const outside = { ...seasons[0], id: '00000000-0000-4000-8000-000000000999', name: 'Independent show', metadata: { section: 'tv-tube', series: 'Independent show' }, tags: [] };
  await page.addInitScript(() => {
    localStorage.setItem('i18nextLng', 'en');
    sessionStorage.setItem('o2-splash-seen', 'true');
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/rest/v1/v_playlist_exhibition?*', route => route.fulfill({ json: [...largeCatalog, outside] }));
  await page.goto('/tv-tube');
  await expect(page.getByRole('heading', { name: 'Archive 01', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Archive 08', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Archive 01 — Season 13', exact: true })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Browse shows' }).locator('option[value="Archive 08"]')).toHaveCount(1);

  await page.getByRole('navigation', { name: 'TV Tube', exact: true }).getByRole('link', { name: 'DiaTV', exact: true }).click();
  await expect(page).toHaveURL(/[?&]universe=diatv/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('DiaTV');
  await expect(page.getByRole('link', { name: 'Independent show', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Archive 02 — Season 11', exact: true })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Archive 02 — Season 12', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Load more', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Archive 02 — Season 12', exact: true })).toHaveCount(1);
  await page.getByRole('searchbox').fill('Archive 08');
  await expect(page.getByRole('link', { name: 'Archive 08 — Season 13', exact: true })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Archive 01 — Season 1', exact: true })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Browse shows' }).selectOption('Archive 08');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Archive 08');
  expect(new URL(page.url()).searchParams.get('universe')).toBe('diatv');
  await expect(page.getByRole('link', { name: 'Archive 08 — Season 13', exact: true })).toHaveCount(1);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`keeps film hero and theme strip geometry stable while titles load (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => localStorage.setItem('i18nextLng', 'en'));
    const collection = { ...seasons[0], id: '00000000-0000-4000-8000-000000000009', name: 'Cinema archive',
      tags: ['comedy', 'drama'], metadata: { section: 'tv-tube', format: 'cinema', collection_kind: 'feature_film_collection' } };
    const video = { id: 'film-geometry', slug: 'film-geometry', title: 'Cinema geometry fixture', duration_seconds: 5400, thumbnail_url: '/placeholder.svg' };
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/rest/v1/v_playlist_exhibition?*', route => route.fulfill({ json: [collection] }));
    await page.route('**/rest/v1/playlist_videos?*', async route => {
      await pending;
      await route.fulfill({ json: Array.from({ length: 3 }, (_, position) => ({
        playlist_id: collection.id, position,
        video: position === 0 ? video : { ...video, id: `film-geometry-${position}`, slug: `film-geometry-${position}`, title: `Cinema supporting title ${position}` },
      })) });
    });
    try {
      await page.goto('/tv-tube?view=films');
      const feature = page.locator('[data-lab-region="tv-film-feature"]');
      const themes = page.getByRole('region', { name: 'Explore cinema by theme' });
      await expect(feature).toBeVisible();
      await expect(themes.getByRole('button', { name: 'All films' })).toBeDisabled();
      const before = await Promise.all([feature.boundingBox(), themes.boundingBox()]);
      release();
      await expect(page.getByRole('heading', { name: video.title, level: 2 })).toBeVisible();
      await expect(themes.getByRole('button', { name: /Comedy/ })).toBeEnabled();
      const after = await Promise.all([feature.boundingBox(), themes.boundingBox()]);
      expect(before.every(Boolean) && after.every(Boolean)).toBe(true);
      expect(Math.abs(after[0]!.height - before[0]!.height)).toBeLessThanOrEqual(2);
      expect(Math.abs(after[0]!.y - before[0]!.y)).toBeLessThanOrEqual(2);
      expect(Math.abs(after[1]!.height - before[1]!.height)).toBeLessThanOrEqual(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    } finally { release(); }
  });
}
