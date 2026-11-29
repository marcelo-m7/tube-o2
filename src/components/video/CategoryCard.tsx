import type { Category } from "@/entities/category/category.types";
import { useTranslation } from "react-i18next";
import { DiscoveryCategoryIcon } from "./DiscoveryCategoryIcon";
import { categoryTone } from "@/entities/category/categoryVisuals";
import { cn } from "@/lib/utils";

interface CategoryCardProps {
  category: Category;
  videoCount?: number;
  onClick?: () => void;
  index?: number;
}

export const CategoryCard = ({ category, videoCount = 0, onClick, index = 0 }: CategoryCardProps) => {
  const { t } = useTranslation();
  
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex min-w-0 flex-col items-center justify-center gap-3 p-4 border border-border transition-colors duration-150",
        "bg-card hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-safe:active:scale-[0.98]",
        "min-w-[144px] sm:min-w-[180px] flex-1 motion-safe:animate-fade-up"
      )}
      style={{ 
        animationDelay: `${index * 0.05}s`
      }}
    >
      <div 
        className={cn("w-14 h-14 flex items-center justify-center border motion-safe:transition-transform motion-safe:group-hover:-rotate-3",categoryTone(category.slug))}
      >
        <DiscoveryCategoryIcon slug={category.slug} icon={category.icon} className="w-7 h-7" />
      </div>
      
      <div className="text-center space-y-1">
        <h3 className="font-bold text-sm sm:text-base text-foreground group-hover:underline break-words normal-case tracking-normal">
          {category.name}
        </h3>
        <p className="text-xs text-muted-foreground font-medium">
          {t('homeExhibition.categories.videoCount', {count: videoCount})}
        </p>
      </div>

    </button>
  );
};