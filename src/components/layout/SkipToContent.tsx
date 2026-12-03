import { useTranslation } from 'react-i18next';

export function SkipToContent() {
  const {t} = useTranslation();
  return <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-[calc(0.75rem+var(--o2-safe-left))] focus:top-[calc(0.75rem+var(--o2-safe-top))] focus:z-[100] focus:border-2 focus:border-foreground focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground focus:font-bold focus:outline-none focus:ring-2 focus:ring-ring"
    onClick={event=>{
      const main = document.getElementById('main-content');
      if (!main) return;
      event.preventDefault();
      main.focus();
    }}>{t('header.skipToContent')}</a>;
}
