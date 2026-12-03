import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Playlist } from '@/entities/playlist/playlist.types';
import { useCollectionSocial } from '../queries/useCollectionSocial';

export function CollectionCommunity({playlist,isAuthor,canEdit}:{playlist:Playlist;isAuthor:boolean;canEdit:boolean}) {
  const {t}=useTranslation();
  const {query,mutation,user}=useCollectionSocial(playlist.id);
  const tr=(key:string)=>t('communityCollections.'+key);
  if(!user) return playlist.is_public ? <Button asChild variant="outline" className="mb-4"><Link to="/auth">{tr('login')}</Link></Button> : null;
  if(query.isLoading) return <p role="status" className="mb-4 text-sm">{tr('loading')}</p>;
  if(query.isError) return <div role="alert" className="mb-4 text-sm">{tr('error')} <Button size="sm" variant="outline" onClick={()=>void query.refetch()}>{t('videos.retry')}</Button></div>;
  const own=query.data?.requests.find(r=>r.requester_id===user.id);
  const pending=query.data?.requests.filter(r=>r.status==='pending')??[];
  return <section className="space-y-3 [&_button]:min-h-11 [&_button]:whitespace-normal">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {(playlist.is_public || query.data?.following) && !isAuthor && <Button variant="outline" disabled={mutation.isPending} aria-pressed={!!query.data?.following} onClick={()=>mutation.mutate({type:'follow',following:!query.data?.following})}><Bell className="mr-2 h-4 w-4" aria-hidden="true"/>{tr(query.data?.following?'unfollow':'follow')}</Button>}
      {!canEdit && playlist.is_public && !own && <Button variant="outline" disabled={mutation.isPending} onClick={()=>mutation.mutate({type:'request'})}><Users className="mr-2 h-4 w-4" aria-hidden="true"/>{tr('request')}</Button>}
      {!isAuthor && own && <span role="status" className="text-sm">{tr(own.status)} {own.status==='pending' && <Button variant="ghost" size="sm" disabled={mutation.isPending} onClick={()=>mutation.mutate({type:'decide',requestId:own.id,status:'cancelled'})}>{tr('cancel')}</Button>}</span>}
    </div>
    {isAuthor && pending.length>0 && <div className="space-y-2 rounded-lg border border-border/60 bg-card p-3"><h2 className="font-semibold">{tr('requests')}</h2>{pending.map(req=><div key={req.id} className="flex flex-wrap items-center gap-2"><span className="min-w-0 flex-1 break-words text-sm">{query.data?.names[req.requester_id]??req.requester_id}</span><Button size="sm" disabled={mutation.isPending} onClick={()=>mutation.mutate({type:'decide',requestId:req.id,status:'approved'})}>{tr('approve')}</Button><Button size="sm" variant="outline" disabled={mutation.isPending} onClick={()=>mutation.mutate({type:'decide',requestId:req.id,status:'rejected'})}>{tr('reject')}</Button></div>)}</div>}
    {mutation.isError && <p role="alert" className="text-sm text-destructive">{tr('error')}</p>}
  </section>;
}
