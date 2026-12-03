import { Component, useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BoundaryProps {
  children: ReactNode;
  routeKey: string;
}

interface BoundaryState {
  failed: boolean;
  routeKey: string;
}

function RouteRecovery() {
  const { t } = useTranslation(undefined, { useSuspense: false });
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main id="main-content" data-route-error="true" className="container flex min-h-[100svh] min-w-0 items-center justify-center py-8">
      <section aria-labelledby="route-recovery-title" className="w-full max-w-lg min-w-0 space-y-5 rounded-lg border border-border/60 bg-card p-5 sm:p-8">
        <AlertCircle className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <h1 id="route-recovery-title" ref={title} tabIndex={-1} className="break-words text-2xl font-bold text-foreground sm:text-3xl">{t('routeRecovery.title')}</h1>
        <p className="break-words text-base leading-relaxed text-muted-foreground">{t('routeRecovery.description')}</p>
        <p id="route-recovery-warning" className="text-sm text-muted-foreground">{t('routeRecovery.warning')}</p>
        <div className="flex flex-wrap gap-3">
          <Button type="button" className="min-h-11 whitespace-normal" aria-describedby="route-recovery-warning" onClick={() => window.location.reload()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />{t('routeRecovery.reload')}
          </Button>
          <Button asChild variant="outline" className="min-h-11 whitespace-normal">
            <Link to="/"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('common.backToHome')}</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}

class RouteBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, routeKey: this.props.routeKey };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): BoundaryState | null {
    if (props.routeKey !== state.routeKey) return { failed: false, routeKey: props.routeKey };
    return null;
  }

  render() {
    return this.state.failed ? <RouteRecovery /> : this.props.children;
  }
}

/** Recover route render/import failures without remounting providers or automatically reloading. */
export function RouteErrorBoundary({ children }: { children: ReactNode }) {
  const { key } = useLocation();
  return <RouteBoundary routeKey={key}>{children}</RouteBoundary>;
}
