import type { ReactNode } from 'react';
import { AlertCircle, Inbox, SearchX, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CatalogStateProps {
  kind: 'empty' | 'filtered' | 'error';
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: LucideIcon;
  tone?: 'default' | 'dark';
  compact?: boolean;
}

/** The same recovery pattern for an empty catalog, restrictive filters or a failed request. */
export function CatalogState({ kind, title, description, action, icon, tone = 'default', compact = false }: CatalogStateProps) {
  const Icon = kind === 'error' ? AlertCircle : kind === 'filtered' ? SearchX : icon ?? Inbox;
  return (
    <div className={cn(
      'min-w-0 rounded-lg border border-dashed px-4 text-center sm:px-6',
      compact ? 'py-5 sm:py-6' : 'py-9 sm:py-12',
      tone === 'dark' ? 'dark border-white/15 bg-zinc-900/60 text-white' : 'border-border bg-card/60',
      kind === 'error' && 'border-destructive/40',
    )}>
      <div role={kind === 'error' ? 'alert' : 'status'} className="mx-auto max-w-lg space-y-2 break-words [overflow-wrap:anywhere]">
        <Icon aria-hidden="true" className={cn('mx-auto mb-3', compact ? 'h-7 w-7' : 'h-9 w-9', kind === 'error' ? 'text-destructive' : tone === 'dark' ? 'text-zinc-300' : 'text-muted-foreground')} />
        <h2 className={cn("font-bold normal-case tracking-normal", compact ? "text-base" : "text-lg")}>{title}</h2>
        {description && <p className={cn('text-sm leading-relaxed', tone === 'dark' ? 'text-zinc-300' : 'text-muted-foreground')}>{description}</p>}
      </div>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2 [&_button]:min-h-11 [&_button]:max-w-full [&_button]:whitespace-normal [&_a]:min-h-11 [&_a]:max-w-full [&_a]:whitespace-normal">{action}</div>}
    </div>
  );
}
