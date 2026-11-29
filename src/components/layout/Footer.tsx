import { ArrowRight, Github, Heart, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { footerNavigationSections } from './navigationItems';

export const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className="border-t-2 border-border bg-black text-white">
      <div className="container py-8 md:py-10">
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="min-w-0 space-y-4">
            <Link to="/" className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center bg-primary text-primary-foreground">
                <span className="text-base font-black tracking-tighter">O2</span>
              </div>
              <span className="font-black text-2xl tracking-[0.12em] uppercase">
                Tube<span className="text-primary">O2</span>
              </span>
            </Link>
            <p className="max-w-sm text-lg font-bold leading-snug">
              {t('footer.monynhaStatement')}
            </p>
            <p className="max-w-sm text-sm font-medium leading-7 text-white/65">
              {t('footer.description')}
            </p>
            <div className="flex flex-wrap gap-3">
              <a href="https://github.com/marcelo-m7/tube-o2" target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="inline-flex h-10 w-10 items-center justify-center border border-white/40 text-white hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><Github className="h-5 w-5" aria-hidden="true" /></a>
              <Link to="/contact" aria-label={t('footer.contact')} className="inline-flex h-10 w-10 items-center justify-center border border-white/40 text-white hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><Mail className="h-5 w-5" aria-hidden="true" /></Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
            {footerNavigationSections.map((column) => (
              <div key={column.key} className="min-w-0 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-widest text-white/75">
                  {t(column.labelKey)}
                </h4>
                <ul className="space-y-2 text-sm font-medium">
                  {column.links.map((link) => (
                    <li key={link.to}>
                      <Link to={link.to} className="inline-flex min-h-8 max-w-full items-center gap-1.5 break-words text-white/85 transition-colors hover:text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                        {t(link.labelKey)}
                        <ArrowRight aria-hidden="true" className="h-3 w-3 shrink-0" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>


        </div>

        <div className="mt-8 border-2 border-primary bg-primary p-4 text-black md:flex md:items-center md:justify-between md:gap-6">
          <div>
            <p className="text-2xl font-black uppercase leading-none">{t('footer.finalCta.title')}</p>
            <p className="mt-2 text-sm font-bold text-black/70">{t('footer.finalCta.description')}</p>
          </div>
          <Button asChild variant="outline" className="mt-5 border-black bg-black text-white hover:bg-white hover:text-black md:mt-0">
            <Link to="/submit">
              {t('footer.finalCta.action')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="mt-6 flex flex-col gap-4 border-t border-white/15 pt-6 text-xs font-bold text-white/75 md:flex-row md:items-center md:justify-between">
          <p className="flex items-center gap-1">
            {t('footer.madeWithLove')} <Heart aria-hidden="true" className="h-4 w-4 fill-primary text-primary" />{' '}
            <Link to="/" className="hover:text-primary">
              {t('footer.byOpen2Technology')}
            </Link>
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/privacy" className="hover:text-primary">{t('footer.privacy')}</Link>
            <Link to="/terms" className="hover:text-primary">{t('footer.terms')}</Link>
            <Link to="/cookies" className="hover:text-primary">{t('footer.cookies')}</Link>
            <Link to="/rules" className="hover:text-primary">{t('footer.rules')}</Link>
            <Link to="/contact" className="hover:text-primary">{t('footer.contact')}</Link>
            <Link to="/faq" className="hover:text-primary">{t('footer.faq')}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
