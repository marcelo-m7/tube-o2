/** Share each public discovery page's dynamic import between intent and navigation. */
export function memoizeRouteModule<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | undefined;
  return () => {
    pending ??= Promise.resolve().then(load).catch(error => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}

export const discoveryLoaders = {
  '/videos': memoizeRouteModule(() => import('@/pages/Videos')),
  '/playlists': memoizeRouteModule(() => import('@/pages/Playlists')),
  '/tv-tube': memoizeRouteModule(() => import('@/pages/TvTube')),
};

type ConnectionHints = { saveData?: boolean; effectiveType?: string };
type NetworkHints = { onLine?: boolean; connection?: ConnectionHints };

export function canPrefetchDiscovery(network: NetworkHints): boolean {
  const connection = network.connection;
  return network.onLine !== false && !connection?.saveData &&
    !['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '');
}

export function prefetchDiscoveryRoute(path: string, network: NetworkHints = navigator): void {
  if (!Object.prototype.hasOwnProperty.call(discoveryLoaders, path) || !canPrefetchDiscovery(network)) return;
  // Do not surface speculative errors to the route boundary. Navigation can call
  // the loader again; a browser-cached import failure may still require reload.
  void discoveryLoaders[path as keyof typeof discoveryLoaders]().catch(() => undefined);
}
