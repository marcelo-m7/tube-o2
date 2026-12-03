import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

describe('PWA API cache privacy', () => {
  it('does not register persistent runtime caching of external API responses', () => {
    const config = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    expect(config).not.toContain('runtimeCaching:');
    expect(config).toContain("importScripts: ['purge-legacy-api-cache.js']");
  });

  it('keeps route bundles and modern fonts in precache while excluding duplicate and non-app assets', () => {
    const config = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    expect(config).toContain("globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,gif,webp,woff,woff2,ttf,eot}']");
    expect(config).toContain("'assets/space-grotesk-*.woff'");
    expect(config).toContain("'brand/o2t/**'");
    expect(config).toContain("'social-preview-default.png'");
    expect(config).toContain("'social-preview-replay.png'");
    expect(config).toContain("'stats.html'");
    expect(config).not.toContain("'assets/space-grotesk-*.woff2'");
    expect(config).not.toContain("'placeholder.png'");
    expect(config).not.toContain("'placeholder.svg'");
    expect(config).not.toContain("'assets/**/*.js'");
    expect(config).toContain("navigateFallback: '/index.html'");
  });

  it('uses an explicit registration and does not force waiting workers to activate', () => {
    const config = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    expect(config).toContain("registerType: 'prompt'");
    expect(config).toContain('injectRegister: false');
    expect(config).toContain('skipWaiting: false');
    expect(config).toContain('clientsClaim: true');
  });

  it('removes only the named legacy API caches on activation', async () => {
    const deleteCache = vi.fn(async (_name: string) => true);
    let activate: (event: { waitUntil: (promise: Promise<unknown>) => void }) => void;
    const source = readFileSync(resolve(process.cwd(), 'public/purge-legacy-api-cache.js'), 'utf8');
    runInNewContext(source, {
      caches: { delete: deleteCache },
      self: { addEventListener: (name: string, handler: typeof activate) => {
        if (name === 'activate') activate = handler;
      } },
    });
    let completion: Promise<unknown>;
    activate({ waitUntil: (promise) => { completion = promise; } });
    await completion;
    expect(deleteCache.mock.calls).toEqual([['supabase-cache'], ['google-cache']]);
  });
});
