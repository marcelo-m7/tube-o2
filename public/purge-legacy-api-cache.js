/* Remove runtime API caches created by older Tube O2 service workers. */
self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.all([
    caches.delete('supabase-cache'),
    caches.delete('google-cache'),
  ]));
});
