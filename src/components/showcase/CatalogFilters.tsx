import type { ComponentProps } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function CatalogFilterPanel({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn('mb-6 min-w-0 rounded-lg border border-border/30 bg-card p-3 sm:p-4 [&_button]:min-h-11 [&_button]:min-w-0 [&_button]:whitespace-normal', className)} />;
}

export function CatalogSearchField({ className, ...props }: ComponentProps<typeof Input>) {
  return <div className={cn('relative min-w-0 w-full', className)}>
    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    <Input {...props} type="search" className="h-11 w-full min-w-0 rounded-md border-input bg-muted/50 pl-10 pr-4 text-base focus-visible:ring-ring" />
  </div>;
}
