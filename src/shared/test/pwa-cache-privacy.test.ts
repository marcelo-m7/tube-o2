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
