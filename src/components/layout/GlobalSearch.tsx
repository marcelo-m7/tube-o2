import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, Film, ListVideo, Layers3, Tv, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Command, CommandInput, CommandList, CommandGroup, CommandItem } from '@/components/ui/command';
import { primaryNavigationItems } from '@/components/layout/navigationItems';
import { catalogSearchRoute, searchScopes } from '@/features/videos/globalSearchRoutes';

const icons = { videos: ListVideo, channels: UserRound, collections: Layers3, shows: Tv, films: Film };

export function GlobalSearch() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const term = query.trim();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || event.shiftKey || event.altKey ||
        !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      if (document.querySelector('[aria-modal="true"], [role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
      event.preventDefault();
      setOpen(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setQuery('');
  }

  function go(route: string) {
    changeOpen(false);
    navigate(route);
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0"
          aria-label={t('globalSearch.title')} aria-keyshortcuts="Control+K Meta+K" title={t('globalSearch.title') + ' (Ctrl/Cmd + K)'}>
          <Search className="h-5 w-5" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-1.5rem)] max-w-lg gap-0 overflow-hidden p-0 elevation-dialog">
        <DialogTitle className="sr-only">{t('globalSearch.title')}</DialogTitle>
        <DialogDescription className="sr-only">{t('globalSearch.description')}</DialogDescription>
        <Command shouldFilter={false} label={t('globalSearch.title')}>
          <CommandInput value={query} onValueChange={setQuery} placeholder={t('globalSearch.placeholder')} className="pr-10 text-base" />
          <CommandList className="max-h-[min(50dvh,320px)] p-1">
            {term ? (
              <CommandGroup heading={t('globalSearch.search')}>
                {searchScopes.map(scope => {
                  const Icon = icons[scope];
                  return <CommandItem key={scope} value={scope} onSelect={() => go(catalogSearchRoute(scope, term))} className="min-h-11 gap-3">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {t('globalSearch.' + scope)}
                  </CommandItem>;
                })}
              </CommandGroup>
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
      </DialogContent>
    </Dialog>
  );
}
