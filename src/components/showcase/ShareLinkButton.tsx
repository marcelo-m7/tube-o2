import { useState } from 'react';
import { Copy, MessageCircle, Share2, Play, Download, Loader2, Eye } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { notify } from '@/shared/lib/notify';
import { shareImage, sharePreviewImage, shareUrl, whatsappShareUrl } from '@/shared/lib/socialShare';

import { ShareCardPreview } from './ShareCardPreview';
import type { CardFormat } from '@/shared/lib/shareCards';

interface ShareLinkButtonProps {
  title: string;
  path: string;
  className?: string;
  image?: string;
  description?: string;
  getPosition?: () => number;
  iconOnly?: boolean;
  label?: string;
}

export function ShareLinkButton({ title, path, className, image, description, getPosition, iconOnly, label }: ShareLinkButtonProps) {
  const { t } = useTranslation();
  const [seconds, setSeconds] = useState(0);
  const [includeTime, setIncludeTime] = useState(false);
  const [format, setFormat] = useState<CardFormat>('story');
  const [exporting, setExporting] = useState(false);
  const [showCardPreview, setShowCardPreview] = useState(false);
  const cardData = { title, description, image, timestamp: includeTime ? seconds : undefined };
  const exportCard = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const { renderShareCard, saveShareCard } = await import('@/shared/lib/shareCards');
      const blob = await renderShareCard({ title, description, image, timestamp: includeTime ? seconds : undefined }, format);
      saveShareCard(blob, format);
      notify.success(t('socialShare.cardSaved'));
    } catch { notify.error(t('socialShare.cardError')); }
    finally { setExporting(false); }
  };
  const url = shareUrl(path, includeTime ? seconds : 0);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      notify.success(t('videoDetails.linkCopied'));
    } catch { notify.error(t('videoDetails.shareFailed')); }
  };
  const nativeShare = async () => {
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title, url });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
    await copy();
  };

  return <Dialog onOpenChange={open => {
    setShowCardPreview(false);
    if (open) {
      const current = getPosition?.() ?? 0;
      setSeconds(Number.isFinite(current) ? Math.min(9999999, Math.max(0, Math.floor(current))) : 0);
      setIncludeTime(false);
    }
  }}>
    <DialogTrigger asChild>
      <Button type="button" variant={iconOnly ? 'ghost' : 'outline'} size={iconOnly ? 'icon' : 'default'} className={className} aria-label={label || t('socialShare.share')}>
        <Share2 className="h-4 w-4" aria-hidden="true" />{!iconOnly && t('socialShare.share')}
      </Button>
    </DialogTrigger>
    <DialogContent className="max-h-[min(90dvh,var(--o2-dialog-safe-height))] w-[var(--o2-dialog-safe-width)] max-w-md overflow-y-auto p-4 sm:p-6">
      <DialogHeader>
        <DialogTitle>O2 Share Studio</DialogTitle>
        <DialogDescription>{t('socialShare.previewHint')}</DialogDescription>
      </DialogHeader>
      <div className="overflow-hidden border border-border bg-card">
        <div className="relative aspect-[1200/630] bg-zinc-950">
          <img src={shareImage(image)} alt="" className="h-full w-full object-contain" onError={event => {
            if (event.currentTarget.src !== sharePreviewImage) event.currentTarget.src = sharePreviewImage;
          }} />
          {image && <span className="absolute bottom-2 right-2 bg-primary p-1.5 text-primary-foreground"><Play className="h-4 w-4 fill-current" aria-hidden="true" /></span>}
        </div>
        <div className="space-y-1 border-t border-border p-3">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">open2.tech · Tube O2</p>
          <p className="break-words font-bold leading-tight">{title}</p>
          {description && <p className="line-clamp-2 break-words text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {getPosition && <div className="space-y-2">
        <label className="flex min-h-9 items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={includeTime} onChange={event => setIncludeTime(event.target.checked)} />
          {t('socialShare.startAt')}
        </label>
        {includeTime && <label className="flex flex-wrap items-center gap-2 text-sm">
          {t('socialShare.seconds')}
          <Input className="w-28" type="number" min={0} max={9999999} step={1} value={seconds} onChange={event => setSeconds(Math.min(9999999, Math.max(0, Math.floor(Number(event.target.value) || 0))))} />
        </label>}
      </div>}
      <Input aria-label={t('socialShare.link')} readOnly value={url} onFocus={event => event.currentTarget.select()} />
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" className="min-h-11 px-2" onClick={() => void copy()}><Copy aria-hidden="true" />{t('socialShare.copy')}</Button>
        <Button variant="outline" asChild className="min-h-11 px-2"><a href={whatsappShareUrl(title, url)} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true" />WhatsApp</a></Button>
        {typeof navigator.share === 'function' && <Button type="button" variant="outline" className="col-span-2 min-h-11" onClick={() => void nativeShare()}><Share2 aria-hidden="true" />{t('socialShare.native')}</Button>}
      </div>
      <section className="space-y-2 border-t border-border/20 pt-3" aria-label={t('socialShare.cardTitle')}>
        <div>
          <p className="font-bold">{t('socialShare.cardTitle')}</p>
          <p className="text-xs text-muted-foreground">{t('socialShare.cardHint')}</p>
        </div>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={t('socialShare.cardFormat')}>
          {(['square', 'story', 'landscape'] as const).map(value => (
            <button type="button" key={value} aria-pressed={format === value} disabled={exporting}
              className={'flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 border px-1 py-2 text-center text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ' + (format === value ? 'border-primary bg-primary/10 font-bold' : 'border-border/30 hover:border-primary')}
              onClick={() => setFormat(value)}>
              <span aria-hidden="true" className={'border-2 border-current ' + (value === 'square' ? 'h-6 w-6' : value === 'story' ? 'h-7 w-4' : 'h-4 w-8')} />
              <span>{t('socialShare.format.' + value)}</span>
              <span className="text-[10px] text-muted-foreground">{value === 'square' ? '1:1' : value === 'story' ? '9:16' : '1.91:1'}</span>
            </button>
          ))}
        </div>
        <Button type="button" variant="ghost" className="min-h-11 w-full" aria-expanded={showCardPreview} disabled={exporting} onClick={() => setShowCardPreview(value => !value)}>
          <Eye aria-hidden="true" />{t(showCardPreview ? 'socialShare.hideCardPreview' : 'socialShare.showCardPreview')}
        </Button>
        {showCardPreview ? <ShareCardPreview key={JSON.stringify([format, cardData])} data={cardData} format={format} /> :
          <Button type="button" variant="outline" className="min-h-11 w-full" disabled={exporting} onClick={() => void exportCard()}>
            {exporting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
            {t(exporting ? 'socialShare.cardExporting' : 'socialShare.cardExport')}
          </Button>}
      </section>
    </DialogContent>
  </Dialog>;
}
