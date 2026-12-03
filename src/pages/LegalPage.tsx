import { ArrowLeft, Mail, type LucideIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase';
import { Button } from '@/components/ui/button';
import { useMetaTags } from '@/shared/hooks/useMetaTags';

interface LegalSection {
  title: string;
  body: string;
  items?: string[];
}

interface LegalPageProps {
  translationKey: 'privacy' | 'terms' | 'cookies';
  icon: LucideIcon;
  canonicalPath: string;
}

const metaImage = 'https://open2.tech/social-preview-replay.png';

export const LegalPage = ({ translationKey, icon: Icon, canonicalPath }: LegalPageProps) => {
  const { t } = useTranslation();
  const sections = useMemo(
    () => t(`${translationKey}.sections`, { returnObjects: true }) as LegalSection[],
    [t, translationKey],
  );
  const highlights = useMemo(
    () => t(`${translationKey}.highlights`, { returnObjects: true }) as string[],
    [t, translationKey],
  );

  const title = t(`${translationKey}.title`);
  const description = t(`${translationKey}.description`);

  useMetaTags({
    title: `${title} | Tube O2`,
    description,
    image: metaImage,
    imageAlt: t(`${translationKey}.metaImageAlt`),
    imageWidth: 1200,
    imageHeight: 630,
    imageType: 'image/png',
    url: `https://open2.tech${canonicalPath}`,
  });

  return (
    <MainLayout>
      <PageHero
        compact
        eyebrow={t('legal.eyebrow')}
        title={title}
        description={description}
        actions={
          <Button asChild variant="outline">
            <Link to="/">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {t('common.backToHome')}
            </Link>
          </Button>
        }
        aside={
          <div className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-6">
            <div className="flex h-14 w-14 items-center justify-center border-2 border-primary bg-primary text-primary-foreground">
              <Icon className="h-7 w-7" aria-hidden="true" />
            </div>
            <p className="mt-6 text-xs font-black uppercase tracking-[0.2em] text-muted-foreground">
              {t('legal.lastUpdated')}
            </p>
            <p className="mt-2 text-2xl font-black">{t(`${translationKey}.updatedAt`)}</p>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">{t('legal.reviewNotice')}</p>
          </div>
        }
      />

      <div className="container min-w-0 py-6 sm:py-10">
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <aside className="space-y-4">
            <div className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-5">
              <h2 className="text-sm font-black uppercase tracking-[0.18em] text-muted-foreground">
                {t('legal.summaryTitle')}
              </h2>
              <ul className="mt-5 space-y-3 text-sm font-semibold leading-6">
                {highlights.map((item) => (
                  <li key={item} className="border-l-4 border-primary pl-3">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-[0.18em] text-muted-foreground">
                <Mail className="h-4 w-4" aria-hidden="true" />
                {t('legal.contactTitle')}
              </h2>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">{t('legal.contactDescription')}</p>
              <Button asChild variant="outline" className="mt-5 w-full justify-center">
                <Link to="/contact">{t('legal.contactAction')}</Link>
              </Button>
            </div>
          </aside>

          <section className="min-w-0 space-y-5">
            {sections.map((section) => (
              <article key={section.title} className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-6">
                <h2 className="break-words text-xl font-black leading-tight sm:text-2xl">{section.title}</h2>
                <p className="mt-4 break-words text-base leading-7 text-muted-foreground">{section.body}</p>
                {section.items && section.items.length > 0 && (
                  <ul className="mt-5 space-y-3 text-sm leading-6 text-muted-foreground">
                    {section.items.map((item) => (
                      <li key={item} className="flex gap-3">
                        <span className="mt-2 h-2 w-2 shrink-0 bg-primary" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </section>
        </div>
      </div>
    </MainLayout>
  );
};
