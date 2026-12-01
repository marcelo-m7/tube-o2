// Paired foreground/surface tones are intentional; do not use arbitrary DB colors as text.
const tones = {
  humor: 'bg-fuchsia-100 text-fuchsia-950 border-fuchsia-400 dark:bg-fuchsia-950 dark:text-fuchsia-100 dark:border-fuchsia-700',
  culture: 'bg-amber-100 text-amber-950 border-amber-400 dark:bg-amber-950 dark:text-amber-100 dark:border-amber-700',
  music: 'bg-pink-100 text-pink-950 border-pink-400 dark:bg-pink-950 dark:text-pink-100 dark:border-pink-700',
  recipes: 'bg-orange-100 text-orange-950 border-orange-400 dark:bg-orange-950 dark:text-orange-100 dark:border-orange-700',
  design: 'bg-violet-100 text-violet-950 border-violet-400 dark:bg-violet-950 dark:text-violet-100 dark:border-violet-700',
  tech: 'bg-sky-100 text-sky-950 border-sky-400 dark:bg-sky-950 dark:text-sky-100 dark:border-sky-700',
  learning: 'bg-emerald-100 text-emerald-950 border-emerald-400 dark:bg-emerald-950 dark:text-emerald-100 dark:border-emerald-700',
  nostalgia: 'bg-yellow-100 text-yellow-950 border-yellow-400 dark:bg-yellow-950 dark:text-yellow-100 dark:border-yellow-700',
  curiosity: 'bg-teal-100 text-teal-950 border-teal-400 dark:bg-teal-950 dark:text-teal-100 dark:border-teal-700',
  neutral: 'bg-muted text-foreground border-border',
} as const;
const slugs: Readonly<Record<string,keyof typeof tones>> = {
  'memes-iconicos':'humor',humor:'humor',cultura:'culture',cinema:'culture','tv-tube':'design',musica:'music',receitas:'recipes','receitas-tradicionais':'recipes',design:'design',tech:'tech',tecnologia:'tech',educacao:'learning',matematica:'learning',tutoriais:'tech','tutoriais-antigos':'nostalgia',nostalgia:'nostalgia',curiosidades:'curiosity',
};
export function categoryMood(slug?: string|null): keyof typeof tones {
  const key=slug?.trim().toLowerCase() ?? '';
  return Object.prototype.hasOwnProperty.call(slugs,key) ? slugs[key] : 'neutral';
}
export function categoryTone(slug?: string|null) {
  return tones[categoryMood(slug)];
}
