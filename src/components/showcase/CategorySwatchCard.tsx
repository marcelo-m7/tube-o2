import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { DiscoveryCategoryIcon } from '@/components/video/DiscoveryCategoryIcon';
import { categoryRoute } from '@/features/home/discovery';
import type { HomeCategory } from '@/entities/home/home.types';
import { cn } from '@/lib/utils';

interface CategorySwatchCardProps {
  category: HomeCategory;
  className?: string;
}

export function CategorySwatchCard({ category, className }: CategorySwatchCardProps) {
  const { t } = useTranslation();

  return (
    <Link
      to={categoryRoute([category.id])}
      className={cn(
        'group flex min-h-28 flex-col justify-between border-2 border-border bg-card p-4 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="relative flex h-9 w-9 items-center justify-center border border-border bg-muted"><DiscoveryCategoryIcon slug={category.slug} className="h-5 w-5" /><span aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-1" style={{backgroundColor: category.color}} /></span>
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </div>
      <div>
        <h3 className="text-sm font-bold leading-tight">{category.name}</h3>
        <p className="mt-2 text-xs font-black uppercase text-muted-foreground">
          {category.video_count >= 0 ? t('homeExhibition.categories.videoCount', { count: category.video_count }) : t('homeExhibition.actions.viewAllVideos')}
        </p>
      </div>
    </Link>
  );
}
