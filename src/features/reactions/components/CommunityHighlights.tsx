import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Laugh, Sparkles, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { LazyImage } from '@/shared/components/LazyImage';
import { getVideoRoute } from '@/entities/video/video.routes';
import { reactionTypes, type ReactionType, type ReactionPeriod } from '@/entities/reaction/reaction.types';
import { useReactionHighlights } from '../queries/useVideoReactions';

const icons = { funny: Laugh, iconic: Sparkles, surprising: Zap };

export function CommunityHighlights() {
  const {t} = useTranslation();
  const [reaction,setReaction] = useState<ReactionType>('funny');
  const [period,setPeriod] = useState<ReactionPeriod>('week');
  const highlights = useReactionHighlights(reaction, period);
  const Icon = icons[reaction];
  return <section aria-label={t('videos.communityPicks.title')} className="border-b-2 border-border py-8">
    <div className="container space-y-4">
      <h2 className="text-2xl font-bold">{t('videos.communityPicks.title')}</h2>
      <p className="text-sm text-muted-foreground">{t(period === 'week' ? 'videos.communityPicks.weekDescription' : 'videos.communityPicks.description')}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('videos.communityPicks.period')}>
        {(['week','all'] as const).map(value => <Button type="button" key={value} size="sm" variant={period===value?'default':'outline'} aria-pressed={period===value} onClick={()=>setPeriod(value)}>{t('videos.communityPicks.'+value)}</Button>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {reactionTypes.map(type => {const TypeIcon = icons[type]; return <Button key={type} type="button" size="sm" variant={reaction===type?'default':'outline'} aria-pressed={reaction===type} onClick={()=>setReaction(type)}><TypeIcon className="mr-2 h-4 w-4" aria-hidden="true" />{t('videos.communityPicks.'+type)}</Button>;})}
      </div>
      {highlights.isLoading ? <Skeleton className="h-32 w-full" /> : highlights.isError ? <div role="alert" className="flex flex-wrap gap-2 items-center text-sm"><span>{t('videos.communityPicks.error')}</span><Button size="sm" variant="outline" onClick={()=>void highlights.refetch()}>{t('videos.retry')}</Button></div> :
        !highlights.data?.length ? <div className="border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-3"><p role="status" className="text-sm">{t(period === 'week' ? 'videos.communityPicks.weekEmpty' : 'videos.communityPicks.empty')}</p><Button asChild variant="outline"><Link to="/videos">{t('videos.communityPicks.explore')}</Link></Button></div> :
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {highlights.data.map(({video,total})=><Link key={video.id} to={getVideoRoute(video)} className="group border border-border bg-card hover:border-primary focus-visible:ring-2 focus-visible:ring-ring">
            <div className="aspect-video"><LazyImage src={video.thumbnail_url} fallbackSrc="/placeholder.png" alt="" /></div>
            <div className="p-3 space-y-2"><h3 className="font-semibold line-clamp-2 group-hover:underline">{video.title}</h3><p className="text-sm text-muted-foreground truncate">{video.channel_name}</p><span className="inline-flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4" aria-hidden="true"/>{t('videoDetails.reactions.'+reaction)} · {total.toLocaleString()}</span></div>
          </Link>)}
        </div>}
    </div>
  </section>;
}
