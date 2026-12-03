import { describe, expect, it, vi } from 'vitest';
import { canPrefetchDiscovery, memoizeRouteModule, prefetchDiscoveryRoute, discoveryLoaders } from './discoveryRouteLoaders';

describe('public discovery loading policy', () => {
  it.each([
    { onLine: false },
    { onLine: true, connection: { saveData: true } },
    { onLine: true, connection: { effectiveType: 'slow-2g' } },
    { onLine: true, connection: { effectiveType: '2g' } },
    { onLine: true, connection: { effectiveType: '3g' } },
  ])('does not speculate with constrained connectivity: %j', network => {
    expect(canPrefetchDiscovery(network)).toBe(false);
  });

  it('allows intent on a normal connection or when hints are unavailable', () => {
    expect(canPrefetchDiscovery({ onLine: true, connection: { effectiveType: '4g' } })).toBe(true);
    expect(canPrefetchDiscovery({ onLine: true })).toBe(true);
  });

  it('uses only the allowlisted public routes and does not request private routes', () => {
    expect(Object.keys(discoveryLoaders)).toEqual(['/videos', '/playlists', '/tv-tube']);
    expect(() => prefetchDiscoveryRoute('/account/settings', { onLine: true })).not.toThrow();
    expect(() => prefetchDiscoveryRoute('__proto__', { onLine: true })).not.toThrow();
  });

  it('shares in-flight and resolved imports between intent and navigation', async () => {
    const load = vi.fn(async () => ({ default: 'page' }));
    const loader = memoizeRouteModule(load);
    const first = loader();
    expect(loader()).toBe(first);
    await expect(first).resolves.toEqual({ default: 'page' });
    expect(loader()).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not permanently retain a speculative rejection', async () => {
    const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('page');
    const loader = memoizeRouteModule(load);
    await expect(loader()).rejects.toThrow('offline');
    await expect(loader()).resolves.toBe('page');
    expect(load).toHaveBeenCalledTimes(2);
  });
});
