/** Shared media surfaces. Keep content-specific navigation and data outside this module. */
export const mediaCard = {
  surface: 'min-w-0 overflow-hidden rounded-lg border transition-colors',
  standard: 'border-border/60 bg-card hover:border-primary focus-within:border-primary',
  cinema: 'border-white/15 bg-zinc-900 text-white hover:border-primary focus-within:border-primary',
  linkFocus: 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
  thumbnail: 'relative aspect-video overflow-hidden bg-muted/50',
  artworkMotion: 'object-cover motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-[1.025]',
  body: 'min-w-0 p-3 sm:p-4',
  title: 'min-w-0 break-words font-bold normal-case tracking-normal leading-snug',
  metadata: 'min-w-0 break-words text-xs text-muted-foreground',
} as const;
