import { Laugh, Music, Clapperboard, CookingPot, Palette, Cpu, Wrench, BookOpen, Calculator, Folder, Sparkles, Clock3, type LucideIcon } from 'lucide-react';

import { resolveCategoryIcon } from '@/entities/category/category.icons';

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
  humor: Laugh,
  cinema: Clapperboard,
  nostalgia: Clock3,
  curiosidades: Sparkles,
  tecnologia: Cpu,
  receitas: CookingPot,
};

export function DiscoveryCategoryIcon({ slug, icon, className }: { slug: string; icon?: string | null; className?: string }) {
  const normalized = slug.trim().toLowerCase();
  const Icon = Object.prototype.hasOwnProperty.call(icons, normalized) ? icons[normalized] : icon ? resolveCategoryIcon({slug: normalized, icon}) : Folder;
  return <Icon className={className} aria-hidden="true" />;
}
