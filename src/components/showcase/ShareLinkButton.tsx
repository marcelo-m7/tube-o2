import { Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { notify } from '@/shared/lib/notify';

export function ShareLinkButton({ title, path, className }: {title: string; path: string; className?: string}) {
  const { t } = useTranslation();
  const share = async () => {
    const url = new URL(path, 'https://open2.tech');
    if (url.origin !== 'https://open2.tech') return;
    try {
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({ title, url: url.href });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return;
        }
      }
      await navigator.clipboard.writeText(url.href);
      notify.success(t('videoDetails.linkCopied'));
    } catch {
      notify.error(t('videoDetails.shareFailed'));
    }
  };
  return <Button type="button" variant="outline" className={className} onClick={() => void share()}><Share2 className="h-4 w-4" aria-hidden="true" />{t('socialShare.share')}</Button>;
}
