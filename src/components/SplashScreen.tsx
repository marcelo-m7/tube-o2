import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

const SPLASH_KEY = 'o2-splash-seen';

function shouldShowSplash(): boolean {
  // Direct links and reduced-motion users should see content immediately.
  if (window.location.pathname !== '/' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem(SPLASH_KEY) !== 'true';
  } catch {
    return false;
  }
}

export function SplashScreen() {
  const [isVisible, setIsVisible] = useState(shouldShowSplash);
  const [isZooming, setIsZooming] = useState(false);

  useEffect(() => {
    if (!isVisible) return;
    try {
      sessionStorage.setItem(SPLASH_KEY, 'true');
    } catch {
      // Restricted storage must not prevent navigation.
    }

    const zoomTimer = window.setTimeout(() => setIsZooming(true), 350);
    const removeTimer = window.setTimeout(() => setIsVisible(false), 550);
    return () => {
      window.clearTimeout(zoomTimer);
      window.clearTimeout(removeTimer);
    };
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <div aria-hidden="true" className="fixed inset-0 z-[100] flex items-center justify-center bg-background text-foreground overflow-hidden pointer-events-none motion-reduce:hidden">
      <div className={cn('splash-container flex items-center justify-center', isZooming && 'zoom-out')}>
        <svg viewBox="0 0 200 200" className="w-32 h-32 md:w-48 md:h-48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M 65,40 L 155,100 L 65,160 Z" pathLength="1000" className="splash-path" />
        </svg>
      </div>
    </div>
  );
}
