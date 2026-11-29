import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Laugh, Sparkles, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { reactionTypes, reactionCounts } from '@/entities/reaction/reaction.types';
import { useVideoReactions } from '../queries/useVideoReactions';

const icons = { funny: Laugh, iconic: Sparkles, surprising: Zap };
export function VideoReactions({ videoId }: {videoId: string}) {
  const {t} = useTranslation();
  const {userId,loading,totals,own,mutation} = useVideoReactions(videoId);
  const counts = totals.data ?? reactionCounts([]);
  const hasError = totals.isError || (!!userId && own.isError);
  return <section aria-label={t('videoDetails.reactions.title')} className="border-y border-border py-4 space-y-3">
    <div><h2 className="font-bold">{t('videoDetails.reactions.title')}</h2><p className="text-sm text-muted-foreground">{t('videoDetails.reactions.description')}</p></div>
    {hasError ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">{t('videoDetails.reactions.loadError')}<Button size="sm" variant="outline" onClick={() => {void totals.refetch(); if(userId) void own.refetch();}}>{t('videoDetails.reactions.retry')}</Button></div> : <div className="flex flex-wrap gap-2" aria-busy={totals.isLoading || (!!userId && own.isLoading) || mutation.isPending}>
      {reactionTypes.map(reaction => {
        const Icon = icons[reaction]; const active = own.data?.includes(reaction) ?? false;
        const label = t('videoDetails.reactions.' + reaction);
        return <Button key={reaction} className="group motion-safe:active:scale-[.98]" size="sm" variant={active ? 'default' : 'outline'} aria-label={label + ' ' + (totals.isLoading ? '…' : counts[reaction])} aria-pressed={active} disabled={!userId || loading || totals.isLoading || own.isLoading || own.isFetching || mutation.isPending} onClick={() => {
          if(userId) mutation.mutate({videoId,userId,reaction,active:!active});
        }}><Icon aria-hidden="true" className="mr-2 h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:scale-110 motion-safe:group-active:scale-90" />{label}<span className="ml-2 tabular-nums">{totals.isLoading ? '…' : counts[reaction]}</span></Button>;
      })}
    </div>}
    {!loading && !userId && <Link to="/auth" className="text-sm font-semibold hover:underline">{t('videoDetails.reactions.login')}</Link>}
    {mutation.isError && <p role="alert" className="text-sm text-destructive">{t('videoDetails.reactions.saveError')}</p>}
  </section>;
}
