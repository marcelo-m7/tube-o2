import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { notify } from '@/shared/lib/notify';

const OFFLINE_NOTICE = 'o2-connectivity-offline';
const RESTORED_NOTICE = 'o2-connectivity-restored';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

function getOnline() {
  return navigator.onLine;
}

/** Browser connectivity is advisory, not a health check of Supabase or YouTube. */
export function ConnectivityNotice() {
  const online = useSyncExternalStore(subscribe, getOnline, () => true);
  const previous = useRef(online);
  const { t } = useTranslation(undefined, { useSuspense: false });

  useEffect(() => {
    if (!online) {
      notify.dismiss(RESTORED_NOTICE);
      notify.warning(t('connectivity.offline'), {
        id: OFFLINE_NOTICE,
        description: t('connectivity.offlineHint'),
        duration: Infinity,
      });
    } else if (!previous.current) {
      notify.dismiss(OFFLINE_NOTICE);
      notify.info(t('connectivity.restored'), {
        id: RESTORED_NOTICE,
        description: t('connectivity.restoredHint'),
      });
    }
    previous.current = online;
  }, [online, t]);

  useEffect(() => () => {
    notify.dismiss(OFFLINE_NOTICE);
    notify.dismiss(RESTORED_NOTICE);
  }, []);

  return null;
}
