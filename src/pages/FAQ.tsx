import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { InstitutionalLayout } from '@/components/layout/InstitutionalLayout';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

const faqKeys = ['q1', 'q2', 'q3', 'q4', 'q5'] as const;

export default function FAQ() {
  const { t } = useTranslation();

  return (
    <InstitutionalLayout title={t('faq.title')} description={t('faq.description')}>
      <div className="container min-w-0 max-w-4xl space-y-5 py-6 sm:py-10">
        <div className="min-w-0 rounded-lg border border-border/60 bg-card px-4 sm:px-6">
          <Accordion type="single" collapsible className="w-full min-w-0">
            {faqKeys.map((key) => (
              <AccordionItem key={key} value={key} className="last:border-b-0">
                <AccordionTrigger className="min-h-12 min-w-0 gap-3 break-words text-left text-base font-semibold text-foreground hover:no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:text-lg">
                  <span className="min-w-0 break-words">{t(`faqPage.${key}.question`)}</span>
                </AccordionTrigger>
                <AccordionContent className="break-words text-base leading-relaxed text-muted-foreground">
                  {t(`faqPage.${key}.answer`)}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline" className="min-h-11 whitespace-normal"><Link to="/contact">{t('contact.title')}</Link></Button>
          <Button asChild variant="ghost" className="min-h-11 whitespace-normal"><Link to="/rules">{t('rules.title')}</Link></Button>
        </div>
      </div>
    </InstitutionalLayout>
  );
}
