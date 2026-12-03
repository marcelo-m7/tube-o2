import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const MAX_ENTRIES = 80;
const RESTORE_TIMEOUT_MS = 2500;
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

/** Preserve a history entry's vertical position without changing URL filter behavior. */
const ScrollToTop = () => {
  const { pathname, key, hash } = useLocation();
  const navigationType = useNavigationType();
  const previous = useRef<{ pathname: string; key: string } | null>(null);
  const positions = useRef(new Map<string, number>());

  useEffect(() => {
    if (!('scrollRestoration' in window.history)) return;
    const original = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => { window.history.scrollRestoration = original; };
  }, []);

  useEffect(() => {
    const prior = previous.current;
    previous.current = { pathname, key };
    const remember = () => {
      const entries = positions.current;
      entries.delete(key);
      entries.set(key, window.scrollY);
      if (entries.size > MAX_ENTRIES) {
        const oldest = entries.keys().next().value;
        if (oldest !== undefined) entries.delete(oldest);
      }
    };

    let restoring = false;
    let observer: ResizeObserver | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      restoring = false;
      observer?.disconnect();
      clearTimeout(timeout);
    };
    const onScroll = () => { if (!restoring) remember(); };
    const interrupt = () => { if (restoring) { stop(); remember(); } };
    const onKey = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) interrupt();
    };

    const saved = navigationType === 'POP' ? positions.current.get(key) : undefined;
    // Query-only PUSH/REPLACE keeps the current viewport; POP restores its own history entry.
    if (prior && !hash && (prior.pathname !== pathname || (prior.key !== key && saved !== undefined))) {
      if (saved === undefined || saved <= 0) {
        window.scrollTo(0, 0);
      } else {
        restoring = true;
        const restore = (force = false) => {
          if (!restoring) return;
          const root = document.scrollingElement ?? document.documentElement;
          const available = Math.max(0, root.scrollHeight - window.innerHeight);
          if (!force && available < saved) return;
          stop();
          window.scrollTo(0, Math.min(saved, available));
          remember();
        };
        // A lazy route or cached catalog can grow after its loading placeholder.
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => restore());
          observer.observe(document.body);
        }
        timeout = setTimeout(() => restore(true), RESTORE_TIMEOUT_MS);
        restore();
      }
    }
    if (!restoring) remember();

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', interrupt, { passive: true });
    window.addEventListener('touchstart', interrupt, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      stop();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', interrupt);
      window.removeEventListener('touchstart', interrupt);
      window.removeEventListener('keydown', onKey);
    };
  }, [pathname, key, hash, navigationType]);

  return null;
};

export default ScrollToTop;
