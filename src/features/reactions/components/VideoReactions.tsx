import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Laugh, Sparkles, Zap, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { reactionTypes, reactionCounts } from '@/entities/reaction/reaction.types';
import { useVideoReactions } from '../queries/useVideoReactions';

const icons = { funny: Laugh, iconic: Sparkles, surprising: Zap };

export function VideoReactions({ videoId }: {videoId: string}) {
  const {t} = useTranslation();
  const {userId,loading,totals,own,mutation} = useVideoReactions(videoId);
  const counts = totals.data ?? reactionCounts([]);
  const hasError = totals.isError || (!!userId && own.isError);
  const blocked = !userId || loading || totals.isLoading || own.isLoading || own.isFetching || mutation.isPending;
  // A mutation can finish after an account or video change. Never display its
  // private confirmation in another viewer's context.
  const currentAction = mutation.variables?.userId === userId && mutation.variables?.videoId === videoId ? mutation.variables : undefined;
  const announcement = currentAction && (mutation.isPending ? t('videoDetails.reactions.saving')
    : mutation.isSuccess ? t(currentAction.active ? 'videoDetails.reactions.added' : 'videoDetails.reactions.removed', {
      reaction: t('videoDetails.reactions.' + currentAction.reaction),
    }) : '');
  return <section aria-label={t('videoDetails.reactions.title')} className="border-y border-border py-4 space-y-3">
    <div><h2 className="font-bold">{t('videoDetails.reactions.title')}</h2><p className="text-sm text-muted-foreground">{t('videoDetails.reactions.description')}</p></div>
    {hasError ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">{t('videoDetails.reactions.loadError')}<Button size="sm" variant="outline" onClick={() => {void totals.refetch(); if(userId) void own.refetch();}}>{t('videoDetails.reactions.retry')}</Button></div> : <div className="flex flex-wrap gap-2" aria-busy={totals.isLoading || (!!userId && own.isLoading) || mutation.isPending}>
      {reactionTypes.map(reaction => {
        const Icon = icons[reaction];
        const active = own.data?.includes(reaction) ?? false;
        const pending = mutation.isPending && currentAction?.reaction === reaction;
        const label = t('videoDetails.reactions.' + reaction);
        return <Button key={reaction} type="button"
          className="group min-h-11 normal-case tracking-normal motion-safe:active:scale-[.98] aria-disabled:cursor-not-allowed aria-disabled:opacity-70"
          size="sm" variant={active ? 'default' : 'outline'}
          aria-label={label + ' ' + (totals.isLoading ? '…' : counts[reaction])} aria-pressed={active} aria-disabled={blocked}
          onClick={() => { if (!blocked && userId) mutation.mutate({videoId,userId,reaction,active:!active}); }}>
          {pending ? <Loader2 aria-hidden="true" className="mr-1 h-4 w-4 motion-safe:animate-spin" /> : <Icon aria-hidden="true" className="mr-1 h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:scale-110 motion-safe:group-active:scale-90" />}
          {label}
          {active && <Check aria-hidden="true" className="h-3.5 w-3.5" />}
          <span className="ml-1 tabular-nums">{totals.isLoading ? '…' : counts[reaction]}</span>
        </Button>;
      })}
    </div>}
    {!loading && !userId && <Link to="/auth" className="text-sm font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t('videoDetails.reactions.login')}</Link>}
    <p role="status" aria-live="polite" className="sr-only">{announcement}</p>
    {currentAction && mutation.isError && <p role="alert" className="text-sm text-destructive">{t('videoDetails.reactions.saveError')}</p>}
  </section>;
}
