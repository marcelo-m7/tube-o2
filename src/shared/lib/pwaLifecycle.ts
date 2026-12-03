/** Observe a waiting update without activating it or reloading other clients. */
export function observeWaitingUpdate(
  registration: ServiceWorkerRegistration,
  container: ServiceWorkerContainer,
  onChange: (waiting: boolean) => void,
): () => void {
  let installing: ServiceWorker | null = null;
  let previous: boolean | undefined;

  const sync = () => {
    const waiting = Boolean(registration.active && registration.waiting?.state === 'installed');
    if (waiting !== previous) {
      previous = waiting;
      onChange(waiting);
    }
  };

  const trackInstalling = () => {
    if (installing !== registration.installing) {
      installing?.removeEventListener('statechange', sync);
      installing = registration.installing;
      installing?.addEventListener('statechange', sync);
    }
    sync();
  };

  registration.addEventListener('updatefound', trackInstalling);
  container.addEventListener('controllerchange', sync);
  trackInstalling();

  return () => {
    installing?.removeEventListener('statechange', sync);
    registration.removeEventListener('updatefound', trackInstalling);
    container.removeEventListener('controllerchange', sync);
  };
}
