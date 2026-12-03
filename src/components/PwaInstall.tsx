import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
};

type InstallState = {
  available: boolean;
  manualApple: boolean;
  failed: boolean;
  install: () => Promise<void>;
};

const InstallContext = createContext<InstallState | null>(null);

export function isAppleMobile(device: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'>): boolean {
  return /iPad|iPhone|iPod/.test(device.userAgent) ||
    (device.platform === 'MacIntel' && device.maxTouchPoints > 1);
}

export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const prompt = useRef<InstallPrompt | null>(null);
  const [available, setAvailable] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [manualApple, setManualApple] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const media = window.matchMedia?.('(display-mode: standalone)');
    const syncDisplay = () => {
      const standalone = Boolean(media?.matches || (navigator as Navigator & { standalone?: boolean }).standalone);
      if (standalone) {
        prompt.current = null;
        setInstalled(true);
        setAvailable(false);
        setFailed(false);
      }
    };
    const capture = (event: Event) => {
      const candidate = event as InstallPrompt;
      if (typeof candidate.prompt !== 'function') return;
      event.preventDefault();
      prompt.current = candidate;
      setAvailable(true);
      setFailed(false);
    };
    const markInstalled = () => {
      prompt.current = null;
      setInstalled(true);
      setAvailable(false);
      setFailed(false);
    };
    setManualApple(isAppleMobile(navigator));
    syncDisplay();
    media?.addEventListener?.('change', syncDisplay);
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', markInstalled);
    return () => {
      media?.removeEventListener?.('change', syncDisplay);
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('appinstalled', markInstalled);
      prompt.current = null;
    };
  }, []);

  async function install() {
    const event = prompt.current;
    if (!event || installed) return;
    // A native event is single-use; consume it before awaiting the result.
    prompt.current = null;
    setAvailable(false);
    try {
      await event.prompt();
    } catch {
      setFailed(true);
    }
  }

  return <InstallContext.Provider value={{
    available: !installed && available,
    manualApple: !installed && manualApple,
    failed: !installed && failed,
    install,
  }}>{children}</InstallContext.Provider>;
}

/** An explicit footer action, never an unsolicited prompt or modal. */
export function PwaInstallAction() {
  const state = useContext(InstallContext);
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const hintId = useId();

  if (!state || (!state.available && !state.manualApple && !state.failed)) return null;

  return <div className="space-y-2">
    {state.available ? (
      <Button type="button" variant="outline" className="min-h-11 max-w-full border-white/40 bg-black text-white hover:bg-white hover:text-black"
        onClick={() => void state.install()}>
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />{t('pwaInstall.action')}
      </Button>
    ) : state.manualApple ? (
      <Button type="button" variant="outline" className="min-h-11 max-w-full border-white/40 bg-black text-white hover:bg-white hover:text-black"
        aria-expanded={expanded} aria-controls={hintId} onClick={() => setExpanded(value => !value)}>
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />{t('pwaInstall.action')}
      </Button>
    ) : null}
    {state.manualApple && !state.available && <p id={hintId} hidden={!expanded} className="max-w-sm text-sm leading-6 text-white/85">{t('pwaInstall.appleHint')}</p>}
    {state.failed && <p role="status" className="max-w-sm text-sm leading-6 text-white/85">{t('pwaInstall.unavailable')}</p>}
  </div>;
}
