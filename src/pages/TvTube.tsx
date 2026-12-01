import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, Film, Play, Search, Sparkles, Tv } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { LazyImage } from '@/shared/components/LazyImage';
import { useMetaTags } from '@/shared/hooks/useMetaTags';
import { usePlaylists } from '@/features/playlists/queries/usePlaylists';
import { TvPersonalShelves } from '@/features/playlists/components/TvPersonalShelves';
import { useGenerateTvCover } from '@/features/playlists/queries/useTvCover';
import { useIsEditor } from '@/features/profile/queries/useProfile';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { groupTvCollections, tvSeason, tvProgramRoute } from '@/entities/playlist/tvTube';
import { tvCoverUrl } from '@/entities/playlist/tvTube.api';

function Poster({ item, onGenerate, pending, grid = false }: { item: Playlist; onGenerate?: (item: Playlist) => void; pending: boolean; grid?: boolean }) {
  const { t } = useTranslation();
  const cover = tvCoverUrl(item);
  const fallback = item.thumbnail_url ?? item.preview_video_thumbnail_url ?? '/placeholder.png';
  const season = tvSeason(item);
  return (
    <article className={grid ? "min-w-0 space-y-2" : "w-40 shrink-0 snap-start space-y-2 sm:w-48 lg:w-52"}>
      <Link to={'/playlists/' + item.id} className="group relative block aspect-[2/3] overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
        <LazyImage src={cover ?? fallback} fallbackSrc={fallback === cover ? '/placeholder.png' : fallback} alt="" fallbackClassName="absolute inset-0 bg-zinc-900" className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105" sizes="(max-width:640px) 160px, 208px" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/5" />
        <div className="absolute left-3 top-3 rounded-sm bg-black/70 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-white">TV TUBE</div>
        {cover && <span className="absolute right-2 top-3 rounded bg-black/75 px-1.5 py-1 text-[10px] text-white">{t('tvTube.aiArt')}</span>}
        <div className="absolute inset-x-0 bottom-0 space-y-1 p-3 sm:p-4">
          {season !== undefined && <p className="text-[11px] font-semibold uppercase tracking-wider text-white/85">{t('tvTube.season', { season })}</p>}
          <h3 className="line-clamp-4 break-words text-base font-black leading-tight text-white sm:text-lg">{item.name}</h3>
          <span className="inline-flex items-center gap-1 text-xs text-white/90"><Play className="h-3 w-3" aria-hidden="true" />{t('tvTube.videoCount', { count: item.video_count ?? 0 })}</span>
        </div>
      </Link>
      {onGenerate && !cover && <Button variant="outline" size="sm" className="w-full border-white/20 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white" disabled={pending} onClick={() => onGenerate(item)}><Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden="true" />{t('tvTube.generate')}</Button>}
    </article>
  );
}

export default function TvTube() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const program = params.get('program') ?? '';
  const search = params.get('q') ?? '';
  const setSearch = (value: string) => setParams(previous => { const next = new URLSearchParams(previous); if (value) next.set('q', value); else next.delete('q'); return next; }, { replace: true });
  const [selected, setSelected] = useState<Playlist | null>(null);
  const { role } = useIsEditor();
  const query = usePlaylists({ tvTube: true, isPublic: true, onlyCollections: true, onlyWithVideos: true });
  const generation = useGenerateTvCover();
  const groups = useMemo(() => groupTvCollections(query.data ?? [], search).filter(group => !program || group.series === program), [query.data, search, program]);
  const allGroups = useMemo(() => groupTvCollections(query.data ?? []), [query.data]);
  const programGroup = allGroups.find(group => group.series === program);
  const featured = program ? programGroup?.entries[0] : allGroups[0]?.entries[0];
  const count = (program ? allGroups.filter(group => group.series === program) : allGroups).reduce((sum, group) => sum + group.entries.length, 0);
  const seriesGroups = groups.filter(group => group.entries.length > 1);
  const standalone = groups.filter(group => group.entries.length === 1).flatMap(group => group.entries);
  useMetaTags({ title: programGroup ? programGroup.series + ' | TV Tube | Tube O2' : 'TV Tube | Tube O2', description: t('tvTube.description'), url: programGroup ? 'https://open2.tech' + tvProgramRoute(programGroup.series) : 'https://open2.tech/tv-tube' });

  function renderPoster(item: Playlist, grid = false) {
    return <Poster key={item.id} item={item} grid={grid} onGenerate={role === 'admin' ? (value) => { generation.reset(); setSelected(value); } : undefined} pending={generation.isPending} />;
  }

  return (
    <MainLayout>
      <div className="min-w-0 overflow-hidden bg-zinc-950 text-white">
        <section className="relative isolate overflow-hidden border-b border-white/10">
          {featured && !search.trim() && (featured.preview_video_thumbnail_url || featured.thumbnail_url) && (
            <LazyImage src={featured.preview_video_thumbnail_url ?? featured.thumbnail_url ?? '/placeholder.png'} fallbackSrc="/placeholder.png" alt="" loading="eager" fetchPriority="high" fallbackClassName="absolute inset-0 -z-20 bg-zinc-950" className="h-full w-full object-cover object-center opacity-50" />
          )}
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-zinc-950 via-zinc-950/85 to-zinc-950/20" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-zinc-950 via-transparent to-zinc-950/30" />
          <div className="container relative space-y-5 py-14 sm:py-20 lg:py-24">
            <div className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[0.3em] text-white/85"><Tv className="h-5 w-5" aria-hidden="true" />TV Tube</div>
            <h1 className="max-w-3xl text-4xl font-black leading-tight tracking-tight sm:text-6xl">{programGroup ? programGroup.series : t('tvTube.title')}</h1>
            <p className="max-w-xl text-base leading-relaxed text-zinc-200 sm:text-lg">{programGroup ? t('tvTube.programDescription') : t('tvTube.description')}</p>
            {count > 0 && <p className="text-sm font-medium text-zinc-300">{t('tvTube.catalogCount', { count, series: program ? 1 : allGroups.length })}</p>}
            {featured && !search.trim() && <div className="max-w-xl space-y-2 pt-3">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-300">{t(program ? 'tvTube.firstCollection' : 'tvTube.featured')}</p>
              <h2 className="text-xl font-bold sm:text-3xl">{featured.name}</h2>
              <Button asChild size="lg" className="bg-white font-bold text-black hover:bg-zinc-200"><Link to={'/playlists/' + featured.id}><Play className="mr-2 h-4 w-4 fill-current" aria-hidden="true" />{t('tvTube.watchCollection')}</Link></Button>
              {!program && <Button asChild variant="outline" size="lg" className="ml-2 border-white/30 bg-zinc-900/70 text-white hover:bg-zinc-800 hover:text-white"><Link to={tvProgramRoute(allGroups[0].series)}>{t('tvTube.viewProgram')}</Link></Button>}
            </div>}
          </div>
        </section>
        <div className="container space-y-10 py-8 pb-16">
          {program && <Link to="/tv-tube" className="inline-flex items-center gap-2 text-sm font-medium text-zinc-300 hover:text-white"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('tvTube.backToTv')}</Link>}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative w-full max-w-md">
              <Search className="absolute left-3 top-3 h-4 w-4 text-zinc-400" aria-hidden="true" />
              <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label={t('tvTube.search')} placeholder={t('tvTube.search')} className="border-white/20 bg-zinc-900 pl-10 text-white placeholder:text-zinc-400" />
            </div>
            <Link to="/playlists?type=collection&theme=tvTube" className="inline-flex items-center gap-2 text-sm font-medium text-zinc-300 hover:text-white">{t('tvTube.allCollections')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
          {query.isLoading && <div role="status" aria-label={t('common.loading')} className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="aspect-[2/3] rounded-xl bg-zinc-800" />)}</div>}
          {query.isError && <div role="alert" className="space-y-3 rounded-xl border border-white/20 p-5"><p>{t('tvTube.loadError')}</p><Button variant="secondary" onClick={() => void query.refetch()}>{t('tvTube.retry')}</Button></div>}
          {!query.isLoading && !query.isError && !groups.length && <div className="space-y-3 py-12 text-center text-zinc-300"><Film className="mx-auto h-10 w-10" aria-hidden="true" /><p>{t(program && !programGroup ? 'tvTube.programNotFound' : search ? 'tvTube.noResults' : 'tvTube.empty')}</p>{search && <Button variant="secondary" onClick={() => setSearch('')}>{t('tvTube.clearSearch')}</Button>}</div>}
          {!program && !search.trim() && <TvPersonalShelves />}
          {!program && seriesGroups.map(group => <section key={group.series} className="space-y-4">
            <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold sm:text-2xl">{group.series}</h2><Link to={tvProgramRoute(group.series)} className="shrink-0 inline-flex items-center gap-1 text-sm font-medium text-zinc-300 hover:text-white">{t('tvTube.viewProgram')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></div>
            <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 sm:gap-4" tabIndex={0} role="region" aria-label={group.series}>{group.entries.map(item => renderPoster(item))}</div>
          </section>)}
          {!program && !!standalone.length && <section className="space-y-4"><h2 className="text-xl font-bold sm:text-2xl">{t('tvTube.moreShows')}</h2><div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 sm:gap-4" tabIndex={0} role="region" aria-label={t('tvTube.moreShows')}>{standalone.map(item => renderPoster(item))}</div></section>}
          {program && groups.length > 0 && <section className="space-y-4"><h2 className="text-xl font-bold sm:text-2xl">{t('tvTube.seasonsAndSpecials')}</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 sm:gap-4">{groups.flatMap(group => group.entries).map(item => renderPoster(item, true))}</div></section>}
          <p className="border-t border-white/10 pt-5 text-xs leading-relaxed text-zinc-400">{t('tvTube.disclaimer')}</p>
        </div>
      </div>
      <AlertDialog open={!!selected} onOpenChange={(open) => { if (!open && !generation.isPending) setSelected(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('tvTube.generate')}</AlertDialogTitle>
            <AlertDialogDescription>{selected?.name} — {t('tvTube.generateConfirm')}</AlertDialogDescription>
          </AlertDialogHeader>
          {generation.isError && <p role="alert" className="text-sm text-destructive">{t('tvTube.generateError')}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={generation.isPending}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction disabled={generation.isPending} onClick={(event) => { event.preventDefault(); if (selected) generation.mutate(selected.id, { onSuccess: () => setSelected(null) }); }}>{t(generation.isPending ? 'tvTube.generating' : 'tvTube.generate')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
}
