import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { notify } from '@/shared/lib/notify';
import { observeWaitingUpdate } from '@/shared/lib/pwaLifecycle';

const NOTICE_ID = 'o2-pwa-update-ready';

/** Register once in the production app. Never force activation or reload an open page. */
export function PwaUpdateNotice() {
  const { t } = useTranslation(undefined, { useSuspense: false });
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    const container = navigator.serviceWorker;

    void container.register('/sw.js', { scope: '/' }).then(registration => {
      if (!disposed) unsubscribe = observeWaitingUpdate(registration, container, setWaiting);
    }).catch(() => {
      // Registration may be blocked by browser privacy settings; the online app remains usable.
    });

    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (waiting) {
      notify.info(t('pwaUpdate.ready'), {
        id: NOTICE_ID,
        description: t('pwaUpdate.hint'),
        duration: Infinity,
      });
    } else {
      notify.dismiss(NOTICE_ID);
    }
    return () => notify.dismiss(NOTICE_ID);
  }, [waiting, t]);

  return null;
}
