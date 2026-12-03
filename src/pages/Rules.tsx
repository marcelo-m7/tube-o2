import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { InstitutionalLayout } from '@/components/layout/InstitutionalLayout';
import { Button } from '@/components/ui/button';

const ruleKeys = ['rule1', 'rule2', 'rule3', 'rule4', 'rule5', 'rule6', 'rule7'] as const;

export default function Rules() {
  const { t } = useTranslation();

  return (
    <InstitutionalLayout title={t('rules.title')} description={t('rules.description')}>
      <div className="container min-w-0 max-w-4xl space-y-5 py-6 sm:py-10">
        <section aria-labelledby="community-guidelines" className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-6">
          <h2 id="community-guidelines" className="mb-5 break-words text-xl font-bold sm:text-2xl">{t('rules.subtitle')}</h2>
          <ol className="divide-y divide-border/60">
            {ruleKeys.map((key, index) => (
              <li key={key} className="flex min-w-0 items-start gap-3 py-4 first:pt-0 last:pb-0">
                <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-sm font-bold tabular-nums text-foreground">{index + 1}</span>
                <p className="min-w-0 break-words pt-1 text-base leading-relaxed text-foreground">{t(`rulesPage.${key}`)}</p>
              </li>
            ))}
          </ol>
        </section>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline" className="min-h-11 whitespace-normal"><Link to="/faq">{t('faq.title')}</Link></Button>
          <Button asChild variant="ghost" className="min-h-11 whitespace-normal"><Link to="/contact">{t('contact.title')}</Link></Button>
        </div>
      </div>
    </InstitutionalLayout>
  );
}
