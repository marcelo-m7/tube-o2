import { useEffect, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { notify } from '@/shared/lib/notify';
import type { CardFormat, ShareCardData } from '@/shared/lib/shareCards';

type Result = { blob: Blob; url: string } | { error: true };

export function ShareCardPreview({ data, format }: { data: ShareCardData; format: CardFormat }) {
  const { t } = useTranslation();
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { title, description, image, timestamp } = data;

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    void import('@/shared/lib/shareCards').then(async ({ renderShareCard }) => {
      const blob = await renderShareCard({ title, description, image, timestamp }, format);
      if (!active) return;
      url = URL.createObjectURL(blob);
      setResult({ blob, url });
    }).catch(() => { if (active) setResult({ error: true }); });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [title, description, image, timestamp, format, attempt]);

  const download = async (blob: Blob) => {
    try {
      const { saveShareCard } = await import('@/shared/lib/shareCards');
      saveShareCard(blob, format);
      notify.success(t('socialShare.cardSaved'));
    } catch { notify.error(t('socialShare.cardError')); }
  };

  if (!result) return <div role="status" className="flex items-center justify-center gap-2 border border-border/20 p-5 text-sm"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{t('socialShare.cardExporting')}</div>;
  if ('error' in result) return <div role="alert" className="space-y-2 border border-border/30 p-3 text-sm">
    <p>{t('socialShare.cardError')}</p>
    <Button type="button" variant="outline" onClick={() => { setResult(null); setAttempt(value => value + 1); }}>{t('socialShare.previewRetry')}</Button>
  </div>;
  return <div className="space-y-2">
    <div className="flex justify-center border border-border/20 bg-muted/40 p-2">
      <img src={result.url} alt={t('socialShare.cardPreviewAlt', { title })} className="max-h-[45dvh] max-w-full object-contain" />
    </div>
    <p className="text-xs text-muted-foreground">{t('socialShare.exactPreview')}</p>
    <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => void download(result.blob)}>
      <Download aria-hidden="true" />{t('socialShare.cardExport')}
    </Button>
  </div>;
}
