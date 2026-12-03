import { describe, expect, it, vi, afterEach } from 'vitest';
import worker, { identifyRoute, injectMeta, resolveMeta } from './social-preview.mjs';
const url = path => new URL(path, 'https://open2.tech');
const cfg = {url:'https://example.supabase.co',key:'sb_publishable_test'};
afterEach(()=>vi.unstubAllGlobals());
describe('edge social previews',()=>{
  it('distinguishes cinema from general TV without tracking parameters',()=>{
    expect(identifyRoute(url('/tv-tube?view=films&utm_source=chat')).meta.url).toBe('https://open2.tech/tv-tube?view=films');
    expect(identifyRoute(url('/tv-tube')).meta.title).not.toContain('Cinema');
  });
  it('preserves canonical editorial scopes without tracking or search parameters',()=>{
    expect(identifyRoute(url('/tv-tube?universe=diatv&utm_source=chat&q=abc')).meta.url).toBe('https://open2.tech/tv-tube?universe=diatv');
    expect(identifyRoute(url('/tv-tube?browse=all&q=abc')).meta.url).toBe('https://open2.tech/tv-tube?browse=all');
    expect(identifyRoute(url('/tv-tube?program=Loba+by+Night&universe=diatv&utm_source=chat')).meta.url).toBe('https://open2.tech/tv-tube?program=Loba+by+Night&universe=diatv');
  });
  it('resolves scoped program previews with a narrow public projection',async()=>{
    const fetch = vi.fn(async()=>new Response(JSON.stringify([{name:'Loba by Night',is_public:true,tv_series:'Loba by Night',tags:['DiaTV'],tv_cover_url:'https://example.com/cover.jpg'}])));
    vi.stubGlobal('fetch',fetch);
    const route = identifyRoute(url('/tv-tube?program=Loba+by+Night&universe=diatv'));
    const meta = await resolveMeta(route,cfg);
    expect(meta.url).toBe(route.meta.url);
    expect(meta.title).toBe('Loba by Night | TV Tube | Tube O2');
    expect(meta.image).toBe('https://example.com/cover.jpg');
    const params = new URL(fetch.mock.calls[0][0]).searchParams;
    expect(params.get('select').split(',')).not.toContain('metadata');
    expect(params.get('select')).toContain('tv_cover_url:metadata->>tv_cover_url');
    expect(params.get('is_public')).toBe('eq.true');
    expect(params.get('video_count')).toBe('gt.0');
    expect(params.get('or')).toContain('tags.cs.{DiaTV}');
  });
  it('does not resolve a non-DiaTV program inside the DiaTV scope even if returned',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify([{name:'Other',is_public:true,tv_series:'Other',tags:[],official_program_url:'https://diatv.live.example/programas/other'}]))));
    const route=identifyRoute(url('/tv-tube?program=Other&universe=diatv'));
    expect(await resolveMeta(route,cfg)).toEqual(route.meta);
  });
  it('projects only the artwork key for public collection previews',async()=>{
    const id='12345678-1234-1234-1234-123456789abc';
    const fetch=vi.fn(async()=>new Response(JSON.stringify([{id,name:'Collection',is_public:true,tv_cover_url:'https://example.com/cover.jpg'}])));
    vi.stubGlobal('fetch',fetch);
    const meta=await resolveMeta(identifyRoute(url('/playlists/'+id)),cfg);
    expect(meta.image).toBe('https://example.com/cover.jpg');
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get('select').split(',')).not.toContain('metadata');
  });
  it('does not process private routes or invalid playlist identifiers',()=>{
    expect(identifyRoute(url('/account/settings'))).toBeNull();
    expect(identifyRoute(url('/playlists/new'))).toBeNull();
  });
  it('resolves a video slug and canonical image with anonymous access',async()=>{
    const fetch = vi.fn(async()=>new Response(JSON.stringify([{id:'id',slug:'video-de-teste',title:'Vídeo',description:'Teste',thumbnail_url:'https://i.ytimg.com/vi/test/hqdefault.jpg'}])));
    vi.stubGlobal('fetch',fetch);
    const meta=await resolveMeta(identifyRoute(url('/videos/video-de-teste?t=42')),cfg);
    expect(meta.url).toBe('https://open2.tech/videos/video-de-teste');
    expect(meta.title).toBe('Vídeo | Tube O2');
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get('slug')).toBe('eq.video-de-teste');
  });
  it('does not expose metadata of a non-public playlist even if returned',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify([{name:'PRIVATE',is_public:false}]))));
    const route=identifyRoute(url('/playlists/12345678-1234-1234-1234-123456789abc'));
    expect(await resolveMeta(route,cfg)).toEqual(route.meta);
  });
  it('keeps the app shell available even when Supabase fails', async()=>{
    const assets={fetch:vi.fn(async request=>new URL(request.url).pathname==='/' ? new Response('<html><head><title>Old</title></head><body><div id="root"></div></body></html>',{headers:{'content-type':'text/html'}}) : new Response('',{status:404}))};
    const response=await worker.fetch(new Request(url('/videos/video-de-teste')), {ASSETS:assets});
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('id="root"');
  });
  it('escapes hostile values and replaces rather than duplicates metadata',()=>{
    const html='<head><title>Old</title><meta property="og:title" content="Old"><link rel="canonical" href="/"></head>';
    const meta={...identifyRoute(url('/videos')).meta,title:'<script>"&'};
    const result=injectMeta(html,meta);
    expect(result).toContain('&lt;script&gt;&quot;&amp;');
    expect(result.match(/property="og:title"/g)).toHaveLength(1);
    expect(result).not.toContain('<script>');
  });
});

describe('anonymous video metadata cache', () => {
  it('reuses successful public metadata without storing session headers', async () => {
    const entries = new Map();
    const cache = {
      match: vi.fn(async key => entries.get(key.url)?.clone()),
      put: vi.fn(async (key, response) => { entries.set(key.url, response.clone()); }),
    };
    const fetch = vi.fn(async () => new Response(JSON.stringify([{id:'id',slug:'video-de-teste',title:'Vídeo'}])));
    vi.stubGlobal('fetch', fetch);
    const route = identifyRoute(url('/videos/video-de-teste'));
    expect(await resolveMeta(route,cfg,cache)).toEqual(await resolveMeta(route,cfg,cache));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(cache.put).toHaveBeenCalledTimes(1);
    const [key,response] = cache.put.mock.calls[0];
    expect(key.headers.has('authorization')).toBe(false);
    expect(key.url).not.toContain(cfg.key);
    expect(response.headers.get('cache-control')).toBe('public, max-age=60');
  });
  it('does not cache missing videos or playlist visibility', async () => {
    const cache = { match: vi.fn(async()=>undefined), put: vi.fn(async()=>undefined) };
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify([]))));
    await resolveMeta(identifyRoute(url('/videos/missing')),cfg,cache);
    expect(cache.put).not.toHaveBeenCalled();
    cache.match.mockClear();
    await resolveMeta(identifyRoute(url('/playlists/12345678-1234-1234-1234-123456789abc')),cfg,cache);
    expect(cache.match).not.toHaveBeenCalled();
  });
});
