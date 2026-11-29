import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { SemanticTagStat } from '@/entities/video/video.api';

interface TopicExplorerProps {
  topics: SemanticTagStat[];
  selected: string[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onToggle: (tag: string) => void;
}

const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function TopicExplorer({ topics, selected, loading, error, onRetry, onToggle }: TopicExplorerProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const ordered = useMemo(() => {
    const unique = new Map<string, SemanticTagStat>();
    for (const topic of topics) {
      if (topic.tag.trim() && topic.video_count > 0) {
        const existing = unique.get(topic.tag);
        if (!existing || existing.video_count < topic.video_count) unique.set(topic.tag, topic);
      }
    }
    return [...unique.values()].sort((a, b) => b.video_count - a.video_count || a.tag.localeCompare(b.tag));
  }, [topics]);
  const search = normalize(query.trim());
  const visible = expanded ? ordered.filter((topic) => normalize(topic.tag).includes(search)) : ordered.slice(0, 8);
  if (!loading && !error && !ordered.length) return null;
  return (
    <section aria-label={t('videos.popularTopics')} className="mb-6 border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-black uppercase tracking-wider">{t('videos.popularTopics')}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{t('videos.topicCountsHint')}</p>
        </div>
        {ordered.length > 8 && <Button variant="ghost" size="sm" aria-expanded={expanded} onClick={() => { setExpanded(!expanded); setQuery(''); }}>{t(expanded ? 'videos.fewerTopics' : 'videos.moreTopics')}</Button>}
      </div>
      {expanded && <Input type="search" className="mb-3 max-w-sm" aria-label={t('videos.findTopic')} placeholder={t('videos.findTopic')} value={query} onChange={(event) => setQuery(event.target.value)} />}
      {loading ? <div className="flex flex-wrap gap-2" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-8 w-24" />)}</div>
        : error && !ordered.length ? <Button size="sm" variant="outline" onClick={onRetry}>{t('videos.retry')}</Button>
        : visible.length ? <div className="flex max-h-52 flex-wrap gap-2 overflow-y-auto">
          {visible.map(({ tag, video_count }) => {
            const active = selected.includes(tag);
            return <button key={tag} type="button" aria-pressed={active} aria-label={`${tag} ${video_count.toLocaleString()}`} onClick={() => onToggle(tag)} className={cn('inline-flex max-w-full items-center gap-2 border px-3 py-1.5 text-left text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:border-foreground')}>
              <span className="truncate">{tag}</span><span className="tabular-nums opacity-80">{video_count.toLocaleString()}</span>
            </button>;
          })}
        </div> : <p className="text-sm text-muted-foreground" role="status">{t('videos.noMatchingTopics')}</p>}
    </section>
  );
}
