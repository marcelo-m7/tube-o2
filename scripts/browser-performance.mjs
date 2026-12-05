import { chromium, devices } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const production = process.argv.includes('--production');
const origin = production ? 'https://open2.tech' : 'http://127.0.0.1:5177';
const profiles = [
  { name: 'mobile', options: devices['Pixel 7'] },
  { name: 'desktop', options: { ...devices['Desktop Chrome'], viewport: {width:1440,height:900} } },
];
const routes = ['/', '/videos', '/playlists?type=collection', '/tv-tube', '/tv-tube?view=films'];
const precacheBudget = 2.4 * 1024 * 1024;
const offlineRoutes = [
  {route:'/',language:'pt'},
  {route:'/videos',language:'en'},
  {route:'/playlists?type=collection',language:'es'},
  {route:'/tv-tube?view=films',language:'fr'},
  {route:'/tv-tube',language:'pt'},
];
const report = {
  schemaVersion: 3, commit: process.env.GITHUB_SHA ?? null, origin,
  scenario: production ? 'anonymous production' : 'local production build; API availability depends on CI configuration',
  observationWindowAfterMainMs: 2000, samples: [], navigationSamples: [], pwa: null,
};
const browser = await chromium.launch({headless:true});
let failed = false;

async function observe(page) {
  await page.addInitScript(() => {
    const state = { lcp: null, cls: 0, fcp: null, supported: [], shifts: [] };
    window.__tubeLab = state;
    for (const type of ['largest-contentful-paint','layout-shift','paint']) {
      if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
      state.supported.push(type);
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          if (type === 'largest-contentful-paint') state.lcp = entry.startTime;
          if (type === 'paint' && entry.name === 'first-contentful-paint') state.fcp = entry.startTime;
          if (type === 'layout-shift' && !entry.hadRecentInput) {
            const allowed = ['home-feature','home-categories','catalog-categories','catalog-results','catalog-filters','tv-feature','tv-filters','tv-genres','tv-film-feature','tv-film-themes'];
            const regions = [...new Set((entry.sources ?? []).map(source => {
              const node = source.node;
              const element = node instanceof Element ? node : node?.parentElement;
              const region = element?.closest('[data-lab-region]')?.getAttribute('data-lab-region');
              return allowed.includes(region) ? region : 'other';
            }))];
            state.shifts.push({time:entry.startTime,value:entry.value,regions});
            let start = -1, last = -1, score = 0;
            for (const shift of state.shifts) {
              if (start < 0 || shift.time-last >= 1000 || shift.time-start >= 5000) {
                start = shift.time; score = 0;
              }
              score += shift.value; last = shift.time;
              state.cls = Math.max(state.cls,score);
            }
          }
        }
      }).observe({type, buffered:true});
    }
  });
}
async function readSample(page, phase, profile, route) {
  const response = phase === 'cold'
    ? await page.goto(origin+route,{waitUntil:'domcontentloaded',timeout:30000})
    : await page.reload({waitUntil:'domcontentloaded',timeout:30000});
  if (!response?.ok()) throw new Error('Navigation did not return a successful response');
  await page.locator('main:not([data-route-error])').first().waitFor({state:'visible',timeout:20000});
  const mainReadyMs = await page.evaluate(()=>performance.now());
  // Deliberate bounded observation window, not networkidle (background traffic may continue).
  await page.waitForTimeout(report.observationWindowAfterMainMs);
  const metrics = await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource');
    const local = resources.filter(entry=>new URL(entry.name,location.href).origin===location.origin);
    const lab = window.__tubeLab;
    return {
      lcpMs:lab?.lcp ?? null, fcpMs:lab?.fcp ?? null,
      cls:lab?.supported.includes('layout-shift') ? lab.cls : null,
      largestLayoutShifts: [...(lab?.shifts ?? [])].sort((a,b)=>b.value-a.value).slice(0,3),
      ttfbMs:navigation?.responseStart ?? null,
      domContentLoadedMs:navigation?.domContentLoadedEventEnd ?? null,
      sameOriginResourceTransferBytes:local.reduce((sum,entry)=>sum+entry.transferSize,0),
      sameOriginResourceCount:local.length,
      resourceCount:resources.length,
      horizontalOverflowPx:Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth),
    };
  });
  return {profile,route,phase,mainReadyMs,...metrics};
}

// Equal dwell periods, independent contexts; shell readiness, not data completion.
async function readNavigationSample(route, mode) {
  const context = await browser.newContext({...profiles[1].options, serviceWorkers:'block', reducedMotion:'reduce'});
  try {
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('i18nextLng','en');
      sessionStorage.setItem('o2-splash-seen','true');
      Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:false,effectiveType:'4g'}});
    });
    const response = await page.goto(origin+'/contact',{waitUntil:'domcontentloaded',timeout:30000});
    if(!response?.ok()) throw new Error('source route unavailable');
    await page.locator('main#main-content').waitFor({state:'visible',timeout:20000});
    const link=page.locator('header').getByRole('navigation',{name:'Navigation'}).locator('a[href="'+route+'"]');
    await link.waitFor({state:'visible',timeout:10000});
    await page.evaluate(() => {
      window.__o2NavLab={started:performance.now(),sourceMain:document.querySelector('main#main-content'),timeOrigin:performance.timeOrigin};
    });
    if(mode==='hover-intent') await link.hover();
    await page.waitForTimeout(350);
    await link.evaluate(element => {
      window.__o2NavLab.clicked=performance.now();
      element.click();
    });
    await page.waitForFunction(path => {
      const state=window.__o2NavLab;
      const main=document.querySelector('main#main-content:not([data-route-error])');
      return state && performance.timeOrigin===state.timeOrigin && location.pathname===path &&
        main && main!==state.sourceMain && main.getBoundingClientRect().height>0;
    },route,{timeout:15000});
    const metrics=await page.evaluate(() => {
      const state=window.__o2NavLab;
      const ready=performance.now();
      const resources=performance.getEntriesByType('resource').filter(entry=>{
        const url=new URL(entry.name,location.href);
        return url.origin===location.origin && url.pathname.endsWith('.js') && entry.startTime>=state.started && entry.startTime<=ready;
      });
      const totals=items=>({count:items.length,transferBytes:items.reduce((sum,entry)=>sum+entry.transferSize,0)});
      return {clickToShellMs:ready-state.clicked,dwellToClickMs:state.clicked-state.started,
        beforeClickJs:totals(resources.filter(entry=>entry.startTime<state.clicked)),
        afterClickJs:totals(resources.filter(entry=>entry.startTime>=state.clicked))};
    });
    return {route,mode,...metrics};
  } finally {await context.close();}
}

try {
  for (const profile of profiles) {
    for (const route of routes) {
      const context = await browser.newContext({...profile.options,serviceWorkers:'block'});
      try {
        const page = await context.newPage();
        await observe(page);
        for(const phase of ['cold','warm']) {
          try {report.samples.push(await readSample(page,phase,profile.name,route));}
          catch {failed=true;report.samples.push({profile:profile.name,route,phase,error:'navigation or main landmark unavailable'});break;}
        }
      } finally {await context.close();}
    }
  }
  for(const route of ['/videos','/playlists','/tv-tube']) {
    for(const mode of ['no-intent','hover-intent']) {
      try {report.navigationSamples.push(await readNavigationSample(route,mode));}
      catch {report.navigationSamples.push({route,mode,error:'SPA shell readiness unavailable'});if(!production) failed=true;}
    }
  }
  const context = await browser.newContext({...devices['Pixel 7'],serviceWorkers:'allow'});
  try {
    const page = await context.newPage();
    await page.goto(origin,{waitUntil:'domcontentloaded',timeout:30000});
    await page.locator('main:not([data-route-error])').first().waitFor({state:'visible',timeout:20000});
    const manifest = await page.evaluate(async () => {
      const links = [...document.querySelectorAll('link[rel="manifest"]')];
      const href = links[0]?.href;
      if (links.length !== 1 || !href || new URL(href).origin !== location.origin) return { valid: false, links: links.length };
      const response = await fetch(href, { credentials: 'same-origin' });
      if (!response.ok) return { valid: false, links: links.length };
      const data = await response.json();
      const items = data.shortcuts ?? [];
      const urls = items.map(item => item.url);
      const expected = ['/videos','/tv-tube','/tv-tube?view=films','/favorites'];
      const shortcutIcons = items.every(item => item.name && item.icons?.some(icon =>
        icon.src === '/pwa-192x192.png' && icon.sizes === '192x192' && icon.type === 'image/png'));
      return { valid: data.name === 'Tube O2' && data.display === 'standalone' && data.start_url === '/' &&
        data.scope === '/' && data.lang === 'pt' && shortcutIcons && JSON.stringify(urls) === JSON.stringify(expected),
        links: links.length, shortcutUrls: urls, shortcutIcons };
    }).catch(() => ({ valid: false, links: 0 }));
    report.manifest = manifest;
    // Older production releases may not contain the new shortcuts yet.
    if (!production && !manifest.valid) failed = true;
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:45000});
    const cache = await page.evaluate(async()=>{
      const names=(await caches.keys()).filter(name=>name.includes('workbox-precache'));
      let entries=0, bodyBytes=0;
      const paths=[];
      const sameOriginAssets=[];
      let unexpectedOriginEntries=0, apiEntries=0;
      for(const name of names){
        const cache=await caches.open(name);
        for(const request of await cache.keys()){
          const response=await cache.match(request);
          const url=new URL(request.url);
          if(url.origin!==location.origin) unexpectedOriginEntries++;
          else paths.push(url.pathname);
          if(/\/(?:rest|auth|functions|storage)\/v1(?:\/|$)/.test(url.pathname)) apiEntries++;
          entries++;
          if(response && response.type!=='opaque') {
            const bytes=(await response.arrayBuffer()).byteLength;
            bodyBytes+=bytes;
            if(url.origin===location.origin) sameOriginAssets.push({path:url.pathname,bytes});
          }
        }
      }
      return {entries,bodyBytes,cacheCount:names.length,unexpectedOriginEntries,apiEntries,
        institutionalBrandEntries:paths.filter(path=>path.startsWith('/brand/o2t/')).length,
        legacyPlaceholderEntries:paths.filter(path=>path==='/placeholder.png').length,
        largestAssets:sameOriginAssets.sort((a,b)=>b.bytes-a.bytes).slice(0,12),
        missingCoreAssets:['/index.html','/placeholder.svg','/pwa-192x192.png','/pwa-512x512.png'].filter(path=>!paths.includes(path)),
        legacyApiCacheCount:(await caches.keys()).filter(name=>name==='supabase-cache'||name==='google-cache').length};
    });
    report.pwa={...cache,budgetBytes:Math.floor(precacheBudget),budgetPassed:cache.bodyBytes<=precacheBudget,offlineShell:false,offlineRoutes:[]};
    if (!cache.entries || cache.cacheCount !== 1 || cache.unexpectedOriginEntries || cache.apiEntries || cache.institutionalBrandEntries || cache.missingCoreAssets.length || cache.legacyApiCacheCount || (!production && cache.legacyPlaceholderEntries) || !report.pwa.budgetPassed) {
      failed=true;
      report.pwa.cachePolicyError='precache budget, core assets or privacy policy failed';
    }
    await context.setOffline(true);
    report.pwa.offlineSvgFallback=await page.evaluate(async()=>{
      try {
        const response=await fetch('/placeholder.svg');
        return response.ok && (await response.text()).includes('<svg');
      } catch { return false; }
    });
    if(!report.pwa.offlineSvgFallback) failed=true;
    // Cold offline navigations exercise precached lazy route and locale chunks.
    for(const {route,language} of offlineRoutes) {
      try {
        await page.evaluate(language=>localStorage.setItem('i18nextLng',language),language);
        const response=await page.goto(origin+route,{waitUntil:'domcontentloaded',timeout:30000});
        if (!response?.ok()) throw new Error('offline navigation failed');
        await page.locator('main:not([data-route-error])').first().waitFor({state:'visible',timeout:20000});
        const expectedHeader={pt:'Início',en:'Home',es:'Inicio',fr:'Accueil'}[language];
        await page.getByRole('link',{name:'Tube O2 — '+expectedHeader,exact:true}).first().waitFor({state:'visible',timeout:10000});
        report.pwa.offlineRoutes.push({route,language,available:true});
      } catch {
        failed=true;
        report.pwa.offlineRoutes.push({route,language,available:false});
      }
    }
    report.pwa.offlineShell=report.pwa.offlineRoutes.every(sample=>sample.available);
  } catch {
    failed=true;
    report.pwa={...report.pwa,error:'service worker control or offline application shell unavailable'};
  } finally {await context.close();}
} finally {
  await browser.close();
  mkdirSync('test-results',{recursive:true});
  writeFileSync('test-results/browser-performance.json',JSON.stringify(report,null,2)+'\n');
  console.table(report.samples);
  console.log('Layout shifts:',JSON.stringify(report.samples.map(({profile,route,phase,largestLayoutShifts})=>({profile,route,phase,largestLayoutShifts}))));
  console.log('SPA navigation:',JSON.stringify(report.navigationSamples));
  console.log('PWA manifest:',JSON.stringify(report.manifest));
  console.log('PWA:',JSON.stringify(report.pwa));
  if(failed) process.exitCode=1;
}
