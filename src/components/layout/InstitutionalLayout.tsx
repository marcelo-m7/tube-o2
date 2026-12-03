import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase/PageHero';
import { Button } from '@/components/ui/button';

interface InstitutionalLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
}

export function InstitutionalLayout({ title, description, children }: InstitutionalLayoutProps) {
  const { t } = useTranslation();
  return (
    <MainLayout>
      <PageHero compact title={title} description={description} actions={
        <Button asChild variant="outline">
          <Link to="/"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('common.backToHome')}</Link>
        </Button>
      } />
      {children}
    </MainLayout>
  );
}
