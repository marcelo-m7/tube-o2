import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const previousPath = useRef(pathname);
  const surface = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const changed = previousPath.current !== pathname;
    previousPath.current = pathname;
    // Do not steal focus on initial load, filter changes, fragment links or history traversal.
    if (!changed || hash || navigationType === 'POP') return;
    if (document.activeElement && document.activeElement !== document.body && document.activeElement !== document.documentElement) return;
    // Only focus a route's existing, explicitly focusable landmark, after its lazy content mounts.
    surface.current?.querySelector<HTMLElement>('main#main-content[tabindex="-1"]')?.focus({ preventScroll: true });
  }, [pathname, hash, navigationType]);

  return (
    <div ref={surface} key={pathname} className="animate-page-enter flex min-h-[100svh] w-full min-w-0 flex-1 flex-col">
      {children}
    </div>
  );
}
