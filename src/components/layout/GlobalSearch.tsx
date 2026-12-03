import { useEffect, useRef, useState, type ComponentType } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { primaryNavigationItems } from '@/components/layout/navigationItems';

type CommandsComponent = ComponentType<{ open: boolean; go: (route: string) => void }>;

export function GlobalSearch({ open, onOpenChange: setOpen }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [Commands, setCommands] = useState<CommandsComponent | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || Commands) return;
    let cancelled = false;
    void import('./GlobalSearchCommands').then(module => {
      if (!cancelled) setCommands(() => module.GlobalSearchCommands);
    }, () => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, [open, Commands, attempt]);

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
  }, [setOpen]);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setFailed(false);
  }

  function go(route: string) {
    changeOpen(false);
    navigate(route);
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 rounded-md"
          aria-label={t('globalSearch.title')} aria-keyshortcuts="Control+K Meta+K" title={t('globalSearch.title') + ' (Ctrl/Cmd + K)'}>
          <Search className="h-5 w-5" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent ref={contentRef} onOpenAutoFocus={event => {
        const target = contentRef.current?.querySelector<HTMLElement>('[role="combobox"], [data-search-loading]');
        if (target) { event.preventDefault(); target.focus(); }
      }} className="o2-search-dialog w-[calc(100%-1.5rem)] max-w-lg gap-0 overflow-y-auto rounded-lg p-0 elevation-dialog max-sm:top-[min(12dvh,4rem)] max-sm:translate-y-0 max-sm:max-h-[calc(100dvh-min(12dvh,4rem)-1rem)]">
        <DialogTitle className="min-h-14 pl-4 pr-16 pb-2 pt-4 break-words text-base font-bold normal-case tracking-normal">{t('globalSearch.title')}</DialogTitle>
        <DialogDescription className="sr-only">{t('globalSearch.description')}</DialogDescription>
        {open && (Commands ? <Commands open={open} go={go} /> : <div className="space-y-3 px-4 pb-4">
          <p role="status" tabIndex={-1} data-search-loading className="text-sm text-muted-foreground outline-none">
            {failed ? t('globalSearch.loadError') : t('common.loading')}
          </p>
          {failed && <>
            <Button type="button" variant="outline" onClick={() => { contentRef.current?.querySelector<HTMLElement>('[data-search-loading]')?.focus(); setFailed(false); setAttempt(value => value + 1); }}>{t('common.retry')}</Button>
            <div className="flex flex-wrap gap-2">
              {primaryNavigationItems.map(({ to, labelKey }) => <Button key={to} variant="ghost" onClick={() => go(to)}>{t(labelKey)}</Button>)}
            </div>
          </>}
        </div>)}
      </DialogContent>
    </Dialog>
  );
}
