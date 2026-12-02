import type { ReactNode } from 'react';
import { LazyImage } from '@/shared/components/LazyImage';
import { cn } from '@/lib/utils';

interface MediaBillboardProps {
  title: string;
  kicker?: string;
  description?: string;
  image?: string;
  imageFallback?: string;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function MediaBillboard({ title, kicker, description, image, imageFallback, actions, children, className }: MediaBillboardProps) {
  return (
    <section className={cn('relative isolate flex min-w-0 flex-col justify-end overflow-hidden bg-zinc-950 text-white', image && 'min-h-[min(34rem,74svh)] md:min-h-[30rem] xl:min-h-[34rem]', className)}>
      {image && <>
        <LazyImage src={image} fallbackSrc={imageFallback} referrerPolicy="no-referrer" alt="" loading="eager" fetchPriority="high"
          fallbackClassName="absolute inset-0 -z-20 bg-zinc-950"
          className="object-cover object-[center_top] md:object-center" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-zinc-950 via-zinc-950/75 to-zinc-950/10 md:bg-gradient-to-r md:from-zinc-950 md:via-zinc-950/75 md:to-zinc-950/10" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden bg-gradient-to-t from-zinc-950 via-transparent to-transparent md:block" />
      </>}
      <div className={cn('container relative space-y-4 pb-8 md:pb-12', image ? 'pt-36 md:pt-24' : 'pt-10 md:pt-16')}>
        {kicker && <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{kicker}</p>}
        <h1 className="max-w-3xl break-words text-[clamp(2rem,5.6vw,4.5rem)] font-bold leading-[1.02] tracking-tight">{title}</h1>
        {description && <p className="max-w-xl text-sm leading-relaxed text-zinc-200 md:text-base">{description}</p>}
        {children}
        {actions && <div className="flex flex-wrap items-center gap-2 pt-1 [&_a]:h-auto [&_a]:min-h-11 [&_a]:whitespace-normal [&_a]:py-2 [&_button]:h-auto [&_button]:min-h-11 [&_button]:whitespace-normal [&_button]:py-2">{actions}</div>}
      </div>
    </section>
  );
}
