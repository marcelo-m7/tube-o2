import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Film, ListVideo, Layers3, Tv, UserRound, ArrowUpRight } from 'lucide-react';
import { Command, CommandInput, CommandList, CommandGroup, CommandItem } from '@/components/ui/command';
import { primaryNavigationItems } from '@/components/layout/navigationItems';
import { catalogSearchRoute, searchScopes } from '@/features/videos/globalSearchRoutes';

const SearchPreview = lazy(() => import('./GlobalSearchPreview').then(module => ({ default: module.GlobalSearchPreview })));
const icons = { videos: ListVideo, channels: UserRound, collections: Layers3, shows: Tv, films: Film };

export function GlobalSearchCommands({ open, go }: { open: boolean; go: (route: string) => void }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const term = query.trim();
  const inputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const input = inputRef.current;
    const active = document.activeElement;
    if (input && (active === document.body || active === input.closest('[role="dialog"]') || active?.matches('[data-search-loading]'))) {
      input.focus();
    }
  }, []);

  return (
    <Command shouldFilter={false} label={t('globalSearch.title')}>
          <CommandInput ref={inputRef} value={query} onValueChange={setQuery} aria-label={t("globalSearch.title")} placeholder={t('globalSearch.placeholder')} className="h-12 text-base" />
          <CommandList className="max-h-[min(62dvh,440px)] max-sm:max-h-[max(5rem,min(62dvh,calc(100dvh-12rem)))] p-2">
            {term ? (
              <>
              <CommandGroup heading={t('globalSearch.search')}>
                {searchScopes.map(scope => {
                  const Icon = icons[scope];
                  return <CommandItem key={scope} value={"scope-"+scope} onSelect={() => go(catalogSearchRoute(scope, term))} className="min-h-11 gap-3">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1 break-words">{t('globalSearch.' + scope)}</span><ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </CommandItem>;
                })}
              </CommandGroup>
              {open && term.length >= 2 && <Suspense fallback={<p role="status" className="p-3 text-xs text-muted-foreground">{t('common.loading')}</p>}><SearchPreview key={term} term={term} onSelect={go} /></Suspense>}
              </>
            ) : (
              <CommandGroup heading={t('globalSearch.browse')}>
                {primaryNavigationItems.map(({ to, icon: Icon, labelKey }) => (
                  <CommandItem key={to} value={to} onSelect={() => go(to)} className="min-h-11 gap-3">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{t(labelKey)}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
  );
}
