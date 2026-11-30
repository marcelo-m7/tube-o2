import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SectionHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  align?: 'start' | 'split';
  className?: string;
  id?: string;
  compact?: boolean;
}

export function SectionHeader({ title, description, action, align = 'split', className, id, compact = false }: SectionHeaderProps) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col',
        compact ? 'mb-4 gap-3' : 'mb-8 gap-5',
        align === 'split' && 'md:flex-row md:items-end md:justify-between',
        className,
      )}
    >
      <div className="min-w-0 max-w-3xl">
        <h2 id={id} className={cn("break-words font-black leading-tight", compact ? "text-2xl md:text-3xl" : "text-3xl md:text-5xl")}>{title}</h2>
        {description && <p className={cn("max-w-2xl break-words text-sm leading-6 text-muted-foreground", compact ? "mt-1" : "mt-4 md:text-base md:leading-7")}>{description}</p>}
      </div>
      {action && <div className="min-w-0 md:shrink-0 [&_button]:max-w-full [&_button]:whitespace-normal [&_a]:max-w-full [&_a]:whitespace-normal">{action}</div>}
    </div>
  );
}
