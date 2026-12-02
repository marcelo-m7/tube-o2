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
