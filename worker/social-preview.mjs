// Public metadata only. The React SPA remains the source of the interactive UI.
const origin = 'https://open2.tech';
const defaultImage = origin + '/social-preview-replay.png';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const safeId = /^[\p{L}\p{N}_-]{1,240}$/u;
const siteDescription = 'Memes, música, filmes, curiosidades e pérolas da internet. Descobre, guarda e partilha os teus favoritos.';
const page = (title, description, path, image = defaultImage, type = 'website') => ({title: title + ' | Tube O2', description, url: origin + path, image, type});
const summary = (value, fallback) => {
  const clean = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  return clean.length > 180 ? clean.slice(0, 179).trimEnd() + '…' : clean || fallback;
};
function publicImage(...values) {
  for (const value of values) {
    if (typeof value !== 'string' || !value.trim()) continue;
    try {
      const url = new URL(value, origin);
      if (url.protocol === 'https:' && !url.username && !url.password && !url.pathname.endsWith('.svg')) return url.href;
    } catch { /* use next fallback */ }
  }
  return defaultImage;
}
export function identifyRoute(url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/tv-tube') {
    const program = url.searchParams.get('program');
    if (url.searchParams.get('view') === 'films') return { meta: page('Cinema e filmes', 'Curtas, longas, documentários e descobertas para a tua próxima sessão.', '/tv-tube?view=films') };
    const diaTv = url.searchParams.get('universe') === 'diatv';
    if (program) {
      const id = program.slice(0, 180);
      const params = new URLSearchParams({program: id});
      if (diaTv) params.set('universe', 'diatv');
      return { kind: 'program', id, diaTv, meta: page(diaTv ? 'DiaTV | TV Tube' : 'TV Tube', 'Programas, temporadas e coleções para maratonar.', '/tv-tube?' + params) };
    }
    if (diaTv) return { meta: page('Universo DiaTV | TV Tube', 'Realities, entrevistas, especiais e cultura pop. Explora os programas e temporadas da DiaTV.', '/tv-tube?universe=diatv') };
    if (url.searchParams.get('browse') === 'all') return { meta: page('Todos os programas | TV Tube', 'Explora o catálogo completo de programas, temporadas e especiais.', '/tv-tube?browse=all') };
    return { meta: page('TV Tube', 'Programas, temporadas, filmes e coleções para maratonar.', path) };
  }
  if (path === '/videos') return {meta: page('Descobre vídeos', siteDescription, path)};
  if (path === '/playlists') return {meta: page('Coleções e playlists', 'Descobertas organizadas pela comunidade, para ver agora ou guardar para depois.', path)};
  const match = path.match(/^\/(videos|playlists)\/([^/]+)$/);
  if (!match) return null;
  let id;
  try { id = decodeURIComponent(match[2]); } catch { return null; }
  if (!safeId.test(id)) return null;
  if (match[1] === 'playlists' && !uuid.test(id)) return null;
  return {kind: match[1], id, meta: page(match[1] === 'videos' ? 'Descobre um vídeo' : 'Descobre uma coleção', siteDescription, path)};
}
async function config(env, request) {
  if (env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY) return {url: env.SUPABASE_URL, key: env.SUPABASE_PUBLISHABLE_KEY};
  const res = await env.ASSETS.fetch(new Request(new URL('/social-public-config.json', request.url)));
  return res.ok && res.headers.get('content-type')?.includes('json') ? res.json() : null;
}
async function lookup(cfg, table, filters, select, cache) {
  if (!cfg?.url || !cfg?.key || cfg.key.startsWith('sb_secret_')) return null;
  if (!cfg.key.startsWith('sb_publishable_')) {
    try {
      const payload = cfg.key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      if (JSON.parse(atob(payload)).role !== 'anon') return null;
    } catch { return null; }
  }
  const url = new URL('/rest/v1/' + table, cfg.url);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co')) return null;
  url.search = new URLSearchParams({select, limit: '1', ...filters}).toString();
  // Only anonymous video metadata is eligible. Playlist/program visibility
  // is checked live; session headers and full HTML never enter this cache.
  const key = table === 'v_video_exhibition' && cache
    ? new Request(origin + '/__edge-cache/video-metadata-v1?' + new URLSearchParams({ upstream: url.href }))
    : null;
  if (key) {
    try {
      const hit = await cache.match(key);
      if (hit) return await hit.json();
    } catch { /* cache failure must not block origin reads */ }
  }
  const response = await fetch(url, {headers: {apikey: cfg.key, ...(!cfg.key.startsWith('sb_publishable_') ? {Authorization: 'Bearer ' + cfg.key} : {})}, signal: AbortSignal.timeout(1800)});
  if (!response.ok) return null;
  const rows = await response.json();
  const row = Array.isArray(rows) ? rows[0] ?? null : null;
  if (key && row?.title) {
    try {
      await cache.put(key, new Response(JSON.stringify(row), {
        headers: {'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60'},
      }));
    } catch { /* an unavailable cache is non-fatal */ }
  }
  return row;
}
export async function resolveMeta(route, cfg, cache) {
  if (!route.kind) return route.meta;
  const id = route.id;
  if (route.kind === 'videos') {
    const columns = 'id,slug,youtube_id,title,description,thumbnail_url,enrichment_short_summary';
    const column = uuid.test(id) ? 'id' : /^[A-Za-z0-9_-]{11}$/.test(id) ? 'youtube_id' : 'slug';
    let row = await lookup(cfg, 'v_video_exhibition', {[column]: 'eq.' + id}, columns, cache);
    if (!row && column !== 'slug') row = await lookup(cfg, 'v_video_exhibition', {slug: 'eq.' + id}, columns, cache);
    if (!row?.title) return route.meta;
    return page(row.title, summary(row.enrichment_short_summary || row.description, 'Descobre este vídeo no Tube O2.'), '/videos/' + encodeURIComponent(row.slug || row.id), publicImage(row.thumbnail_url, /^[A-Za-z0-9_-]{11}$/.test(row.youtube_id) ? 'https://i.ytimg.com/vi/' + row.youtube_id + '/hqdefault.jpg' : null), 'video.other');
  }
  if (route.kind === 'program') {
    const filters = {'metadata->>series':'eq.' + id,'metadata->>section':'eq.tv-tube',is_public:'eq.true',is_ordered:'eq.false',course_code:'is.null',unit_code:'is.null',video_count:'gt.0',order:'activity_at.desc.nullslast,id.asc'};
    if (route.diaTv) filters.or = '(tags.cs.{DiaTV},metadata->>official_program_url.like.https://diatv.live/programas/*)';
    const row = await lookup(cfg, 'v_playlist_exhibition', filters, 'name,description,is_public,thumbnail_url,preview_video_thumbnail_url,tags,tv_series:metadata->>series,tv_cover_url:metadata->>tv_cover_url,official_program_url:metadata->>official_program_url');
    if (!row?.is_public || row.tv_series !== id) return route.meta;
    if (route.diaTv && !row.tags?.some(tag => typeof tag === 'string' && tag.trim().toLowerCase() === 'diatv') &&
        !(typeof row.official_program_url === 'string' && row.official_program_url.startsWith('https://diatv.live/programas/'))) return route.meta;
    const params = new URLSearchParams({program:id});
    if (route.diaTv) params.set('universe', 'diatv');
    return page(id + ' | TV Tube', summary(row.description,'Programas e temporadas para maratonar no TV Tube.'), '/tv-tube?' + params, publicImage(row.tv_cover_url,row.thumbnail_url,row.preview_video_thumbnail_url));
  }
  const row = await lookup(cfg, 'v_playlist_exhibition', {id: 'eq.' + id, is_public: 'eq.true'}, 'id,name,description,is_public,thumbnail_url,preview_video_thumbnail_url,tv_cover_url:metadata->>tv_cover_url');
  if (!row?.is_public || !row.name) return route.meta;
  return page(row.name, summary(row.description, 'Uma coleção da comunidade Tube O2.'), '/playlists/' + encodeURIComponent(row.id), publicImage(row.tv_cover_url, row.thumbnail_url, row.preview_video_thumbnail_url));
}
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function injectMeta(html, meta) {
  const e = escape;
  const tags = [
    '<title>'+e(meta.title)+'</title>',
    '<link rel="canonical" href="'+e(meta.url)+'">',
    '<link rel="alternate" hreflang="pt-PT" href="'+e(meta.url)+'">',
    '<link rel="alternate" hreflang="x-default" href="'+e(meta.url)+'">',
    ...Object.entries({description:meta.description,'twitter:card':'summary_large_image','twitter:title':meta.title,'twitter:description':meta.description,'twitter:image':meta.image,'twitter:image:alt':meta.title,'twitter:url':meta.url}).map(([key,value])=>'<meta name="'+key+'" content="'+e(value)+'">'),
    ...Object.entries({'og:title':meta.title,'og:description':meta.description,'og:image':meta.image,'og:image:alt':meta.title,'og:url':meta.url,'og:type':meta.type,'og:site_name':'Tube O2','og:locale':'pt_PT',...(meta.image===defaultImage?{'og:image:width':'1200','og:image:height':'630','og:image:type':'image/png'}:{})}).map(([key,value])=>'<meta property="'+key+'" content="'+e(value)+'">')
  ].join('\n');
  return html.replace(/<title>[\s\S]*?<\/title>/gi,'')
    .replace(/<meta\b[^>]*(?:name=["'](?:description|twitter:[^"']+)["']|property=["']og:[^"']+["'])[^>]*>/gi,'')
    .replace(/<link\b[^>]*rel=["'](?:canonical|alternate)["'][^>]*>/gi,'')
    .replace(/<\/head>/i, () => tags + '\n</head>');
}
export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
    const route = identifyRoute(new URL(request.url));
    if (!route) return env.ASSETS.fetch(request);
    const shell = await env.ASSETS.fetch(new Request(new URL('/',request.url)));
    if (!shell.ok || !shell.headers.get('content-type')?.includes('text/html')) return shell;
    let meta = route.meta;
    try { if (route.kind) meta = await resolveMeta(route, await config(env, request), globalThis.caches?.default); } catch { /* fail open to SPA */ }
    const headers = new Headers(shell.headers);
    for (const key of ['content-length','content-encoding','etag','last-modified']) headers.delete(key);
    headers.set('cache-control','no-store');
    return new Response(request.method === 'HEAD' ? null : injectMeta(await shell.text(),meta), {status:200,headers});
  }
};
