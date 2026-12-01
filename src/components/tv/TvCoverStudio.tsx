import { ImagePlus, Loader2, Sparkles, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useGenerateTvCover, useCheckTvCoverReadiness } from '@/features/playlists/queries/useTvCover';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { LazyImage } from '@/shared/components/LazyImage';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface TvCoverStudioProps {
  item: Playlist | null;
  onClose: () => void;
}

export function TvCoverStudio({ item, onClose }: TvCoverStudioProps) {
  const { t } = useTranslation();
  const generation = useGenerateTvCover();
  const readiness = useCheckTvCoverReadiness();
  const blocked = readiness.data?.ready === false;
  const reason = readiness.data?.ready === false ? readiness.data.reason : null;
  const readinessKey = reason === 'authorization' ? 'coverCheckAuthorization' : reason === 'provider' ? 'coverCheckProvider' : reason === 'storage' ? 'coverCheckStorage' : 'coverCheckReady';
  const errorKey = generation.error?.message === 'COVER_ADMIN_REQUIRED' ? 'coverCheckAuthorization' : generation.error?.message === 'COVER_NOT_CONFIGURED' ? 'coverCheckProvider' : generation.error?.message === 'COVER_RATE_LIMIT' ? 'coverRateLimit' : generation.error?.message === 'COVER_IN_PROGRESS' ? 'coverInProgress' : 'generateError';
  const thumb = item?.thumbnail_url || item?.preview_video_thumbnail_url;
  const close = () => {
    generation.reset();
    readiness.reset();
    onClose();
  };

  return (
    <Dialog open={item !== null} onOpenChange={open => { if (!open && !generation.isPending && !readiness.isPending) close(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-1rem)] max-w-lg overflow-y-auto rounded-xl border-white/20 bg-zinc-950 text-white" onEscapeKeyDown={event => { if (generation.isPending || readiness.isPending) event.preventDefault(); }}>
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2 pr-6 text-xl tracking-tight"><Sparkles className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />{t('tvTube.studioTitle')}</DialogTitle>
          <DialogDescription className="text-zinc-300">{t('tvTube.generateConfirm')}</DialogDescription>
        </DialogHeader>
        {item && <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-4 rounded-lg border border-white/15 bg-zinc-900 p-3">
          <div className="grid aspect-[2/3] place-items-center overflow-hidden rounded bg-zinc-800">
            {thumb ? <LazyImage src={thumb} alt="" /> : <ImagePlus className="h-6 w-6 text-zinc-400" aria-hidden="true" />}
          </div>
          <div className="min-w-0 space-y-1">
            <h3 className="break-words text-base normal-case tracking-normal">{item.name}</h3>
            <p className="text-sm text-zinc-300">{t('tvTube.videoCount', { count: item.video_count ?? 0 })}</p>
          </div>
        </div>}
        <div className="space-y-2 rounded-lg border border-white/15 p-3">
          <p className="text-sm text-zinc-300">{t('tvTube.coverCheckHint')}</p>
          <Button type="button" variant="outline" className="w-full border-white/20 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white" disabled={generation.isPending || readiness.isPending} onClick={() => readiness.mutate()}>
            {readiness.isPending ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}{t('tvTube.coverCheck')}
          </Button>
          {readiness.data && <p role={blocked ? 'alert' : 'status'} className="text-sm text-zinc-200">{t('tvTube.' + readinessKey)}</p>}
          {readiness.isError && <p role="alert" className="text-sm text-zinc-200">{t('tvTube.coverCheckError')}</p>}
        </div>
        {generation.isError && <p role="alert" className="border border-white/20 p-3 text-sm text-white">{t('tvTube.' + errorKey)}</p>}
        {generation.isPending && <p role="status" className="sr-only">{t('tvTube.generating')}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" className="border-white/20 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white" disabled={generation.isPending || readiness.isPending} onClick={close}>{t('common.cancel')}</Button>
          <Button type="button" disabled={!item || generation.isPending || readiness.isPending || blocked} onClick={() => { if (item) generation.mutate(item.id, { onSuccess: close }); }}>
            {generation.isPending ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
            {t(generation.isPending ? 'tvTube.generating' : 'tvTube.generate')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
