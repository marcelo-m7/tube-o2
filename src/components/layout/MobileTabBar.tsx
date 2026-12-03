import { Heart } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { NavLink } from '@/components/NavLink';
import { primaryNavigationItems } from '@/components/layout/navigationItems';

const tabs = [
  ...primaryNavigationItems.filter(item => item.to !== '/community'),
  { to: '/favorites', labelKey: 'header.favorites', icon: Heart },
];

export function MobileTabBar() {
  const { t } = useTranslation();

  return createPortal(
    <nav aria-label={t('header.quickNavigation')} className="mobile-tab-bar fixed inset-x-0 bottom-0 z-40 border-t border-border/15 bg-background/95 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur-md xl:hidden">
      <ul className="mx-auto grid max-w-2xl grid-cols-5">
        {tabs.map(({ to, labelKey, icon: Icon }) => (
          <li key={to} className="min-w-0">
            <NavLink
              preloadOnIntent
              to={to}
              end={to === '/'}
              className="relative flex min-h-[var(--o2-mobile-tab-height)] flex-col items-center justify-center gap-1 px-1 py-1.5 text-center text-[11px] font-semibold leading-tight text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              activeClassName="bg-primary/10 text-foreground before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:rounded-full before:bg-primary dark:text-primary"
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="max-w-full break-words [overflow-wrap:anywhere]">{t(labelKey)}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>,
    document.body,
  );
}
