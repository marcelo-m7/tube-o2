import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';
import { CatalogState } from '@/components/showcase/CatalogState';

interface BoardEmptyStateProps {
  hasFilters: boolean;
  onReset: () => void;
}

export function BoardEmptyState({ hasFilters, onReset }: BoardEmptyStateProps) {
  const { t } = useTranslation();
  return <CatalogState kind={hasFilters ? 'filtered' : 'empty'}
    title={t(hasFilters ? 'editorialBoard.emptyFilteredTitle' : 'editorialBoard.emptyTitle')}
    description={t(hasFilters ? 'editorialBoard.emptyFilteredDescription' : 'editorialBoard.emptyDescription')}
    action={hasFilters ? <Button variant="outline" onClick={onReset}>{t('editorialBoard.clearFilters')}</Button> : undefined} />;
}
