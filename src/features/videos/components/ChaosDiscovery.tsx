import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Shuffle, Sparkles, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCategories } from '@/features/categories/queries/useCategories';
import { chaosCategoryOrder, chaosRoute, discoverChaosVideo } from '../chaosDiscovery';

export function ChaosDiscovery({ currentVideoId, currentCategoryId, active = false }: {currentVideoId?: string; currentCategoryId?: string | null; active?: boolean}) {
  const { t } = useTranslation();
  const [secret,setSecret] = useState(false);
  const navigate = useNavigate();
  const { data: categories = [], isLoading, isError, refetch } = useCategories();
  const available = chaosCategoryOrder(categories, currentCategoryId, () => 0).length > 0;
  const discovery = useMutation({ mutationFn: () => discoverChaosVideo(categories, currentVideoId, currentCategoryId) });
  return <section aria-label={t('videos.chaos.title')} className="border-2 border-border bg-card p-4 flex flex-wrap items-center justify-between gap-3">
    <div className="min-w-0">
      <h2 className="flex items-center gap-2 font-bold text-lg"><Sparkles aria-hidden="true" className="h-5 w-5" />{t('videos.chaos.title')}</h2>
      <p className="text-sm text-muted-foreground">{t(active ? 'videos.chaos.hint' : 'videos.chaos.description')}</p>
      {active && <div className="mt-2"><button type="button" aria-expanded={secret} onClick={()=>setSecret(value=>!value)} className="text-xs font-bold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring">{t('videos.chaos.secret')}</button>{secret && <p role="status" className="mt-1 text-sm">{t('videos.chaos.secretMessage')}</p>}</div>}
      {discovery.isError && <p role="alert" className="mt-2 text-sm text-destructive">{t('videos.chaos.error')}</p>}
      {discovery.isSuccess && !discovery.data && <p role="status" className="mt-2 text-sm text-muted-foreground">{t('videos.chaos.empty')}</p>}
      {isError && <Button variant="ghost" size="sm" onClick={() => void refetch()}>{t('videos.retry')}</Button>}
    </div>
    <div className="flex flex-wrap gap-2">
      <Button className="group motion-safe:active:scale-[.98]" disabled={!available || isLoading || discovery.isPending} onClick={() => discovery.mutate(undefined, {onSuccess: (video) => { if (video) navigate(chaosRoute(video)); }})}>
        {discovery.isPending ? <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : <Shuffle aria-hidden="true" className="mr-2 h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:rotate-12" />}
        {t(discovery.isPending ? 'videos.chaos.loading' : active ? 'videos.chaos.next' : 'videos.chaos.enter')}
      </Button>
      {active && <Button variant="outline" asChild><Link to="/videos">{t('videos.chaos.exit')}</Link></Button>}
    </div>
  </section>;
}
