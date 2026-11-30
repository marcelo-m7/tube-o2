import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { categoryMood, categoryTone } from '@/entities/category/categoryVisuals';
import { DiscoveryCategoryIcon } from '@/components/video/DiscoveryCategoryIcon';
import { categoryRoute } from '@/features/home/discovery';
import type { HomeCategory } from '@/entities/home/home.types';
import { cn } from '@/lib/utils';

interface CategorySwatchCardProps {
  category: HomeCategory;
  className?: string;
  editorial?: boolean;
}

export function CategorySwatchCard({ category, className, editorial = false }: CategorySwatchCardProps) {
  const { t } = useTranslation();
  const mood = categoryMood(category.slug);

  return (
    <Link
      to={categoryRoute([category.id])}
      className={cn(
        'group flex min-h-28 min-w-0 flex-col justify-between gap-3 border-2 border-border bg-card p-3 sm:p-4 text-left transition-colors hover:border-primary hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center border motion-safe:transition-transform motion-safe:group-hover:-rotate-3", categoryTone(category.slug))}><DiscoveryCategoryIcon slug={category.slug} className="h-6 w-6" /></span>
        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
      </div>
      <div>
        <h3 className="break-words text-sm font-bold leading-tight normal-case tracking-normal">{category.name}</h3>
        {editorial && mood !== 'neutral' && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t('homeExhibition.editorial.categoryMood.'+mood)}</p>}
        <p className="mt-1 text-xs font-medium text-muted-foreground">
          {category.video_count >= 0 ? t('homeExhibition.categories.videoCount', { count: category.video_count }) : t('homeExhibition.actions.viewAllVideos')}
        </p>
      </div>
    </Link>
  );
}
