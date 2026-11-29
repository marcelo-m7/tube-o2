import { Laugh, Music, Clapperboard, CookingPot, Palette, Cpu, Wrench, BookOpen, Calculator, Folder, type LucideIcon } from 'lucide-react';

const icons: Record<string, LucideIcon> = {
  'memes-iconicos': Laugh,
  cultura: Clapperboard,
  musica: Music,
  'receitas-tradicionais': CookingPot,
  design: Palette,
  tech: Cpu,
  'tutoriais-antigos': Wrench,
  educacao: BookOpen,
  matematica: Calculator,
};

export function DiscoveryCategoryIcon({ slug, className }: { slug: string; className?: string }) {
  const Icon = icons[slug] ?? Folder;
  return <Icon className={className} aria-hidden="true" />;
}
