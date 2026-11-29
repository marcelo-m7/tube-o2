import { SkipToContent } from '@/components/layout/SkipToContent';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Film, Layers3 } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { ChaosDiscovery } from '@/features/videos/components/ChaosDiscovery';

export default function NotFound() {
  const {t} = useTranslation();
  return <div className="min-h-screen flex flex-col">
    <SkipToContent />
    <Header />
    <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 scroll-mt-20 container py-10 md:py-16">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="border-2 border-border bg-card p-5 sm:p-8 space-y-4">
          <p className="inline-flex bg-primary px-3 py-1 text-2xl font-black text-primary-foreground tabular-nums">{t('notFound.title')}</p>
          <h1 className="text-3xl md:text-5xl normal-case leading-tight tracking-tight">{t('notFound.description')}</h1>
          <p className="text-muted-foreground">{t('notFound.recovery')}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild><Link to="/videos"><Film aria-hidden="true" />{t('notFound.exploreVideos')}</Link></Button>
            <Button asChild variant="outline"><Link to="/playlists?type=collection"><Layers3 aria-hidden="true" />{t('notFound.exploreCollections')}</Link></Button>
            <Button asChild variant="ghost"><Link to="/"><ArrowLeft aria-hidden="true" />{t('notFound.returnHome')}</Link></Button>
          </div>
        </div>
        <ChaosDiscovery />
      </div>
    </main>
    <Footer />
  </div>;
}
