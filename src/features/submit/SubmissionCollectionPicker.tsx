import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCategories } from '@/features/categories/queries/useCategories';
import { useEditablePlaylists, useCreatePlaylist } from '@/features/playlists/queries/usePlaylists';
import { updateVideoCategory } from '@/entities/video/video.api';
import { saveVideoToCollection } from '@/entities/playlist/collectionSocial.api';
import { playlistKeys } from '@/entities/playlist/playlist.keys';
import { videoKeys } from '@/entities/video/video.keys';
import type { VideoWithCategory } from '@/entities/video/video.types';

export function SubmissionCollectionPicker({video,userId,candidateIds}:{video:VideoWithCategory;userId:string;candidateIds:string[]}) {
  const {t}=useTranslation();
  const tr=(key:string)=>t('communityCollections.'+key);
  const client=useQueryClient();
  const categories=useCategories();
  const playlists=useEditablePlaylists();
  const create=useCreatePlaylist();
  const [category,setCategory]=useState(video.category_id??'');
  const [collection,setCollection]=useState('');
  const [name,setName]=useState('');
  const [saved,setSaved]=useState('');
  const canChangeCategory=video.submitted_by===userId;
  const eligible=[...(playlists.data??[])].sort((a,b)=>{
    const rank=(id:string)=>candidateIds.indexOf(id)<0?Number.MAX_SAFE_INTEGER:candidateIds.indexOf(id);
    return rank(a.id)-rank(b.id)||a.name.localeCompare(b.name);
  });
  const mutate=useMutation({mutationFn:async(action:'category'|'collection'|'create')=>{
    setSaved('');
    if(action==='category') {
      if(!canChangeCategory) throw new Error('Not video owner');
      await updateVideoCategory(video.id,category||null);
    } else if(action==='create') {
      const value=name.trim(); if(!value) throw new Error('Name required');
      const newPlaylist=await create.mutateAsync({name:value,slug:'collection-'+crypto.randomUUID(),is_public:true,is_ordered:false,language:video.language||'pt'});
      setCollection(newPlaylist.id);setName('');
      await saveVideoToCollection(newPlaylist.id,video.id,userId);
    } else {
      if(!eligible.some(p=>p.id===collection)) throw new Error('Not editable');
      await saveVideoToCollection(collection,video.id,userId);
    }
  },onSuccess:async()=>{setSaved(tr('saved'));await Promise.all([client.invalidateQueries({queryKey:playlistKeys.all}),client.invalidateQueries({queryKey:videoKeys.all})]);}});
  return <section className="border border-border p-4 space-y-3">
    <h2 className="font-semibold">{tr('curateTitle')}</h2><p className="text-sm text-muted-foreground">{tr('curateHint')}</p>
    {canChangeCategory && <div className="flex flex-wrap gap-2 items-end"><label className="flex-1 text-sm">{tr('category')}<select aria-label={tr('category')} className="block mt-1 w-full border border-border bg-background p-2" value={category} onChange={e=>setCategory(e.target.value)}><option value="">—</option>{(categories.data??[]).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><Button size="sm" disabled={mutate.isPending||categories.isLoading||categories.isError} onClick={()=>mutate.mutate('category')}>{tr('saveCategory')}</Button></div>}
    <div className="flex flex-wrap gap-2 items-end"><label className="flex-1 text-sm">{tr('collection')}<select aria-label={tr('collection')} className="block mt-1 w-full border border-border bg-background p-2" value={collection} onChange={e=>setCollection(e.target.value)}><option value="">—</option>{eligible.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><Button size="sm" disabled={!collection||mutate.isPending||playlists.isError} onClick={()=>mutate.mutate('collection')}>{tr('add')}</Button></div>
    {!eligible.length&&!playlists.isLoading&&<p className="text-sm text-muted-foreground">{tr('noCollections')}</p>}
    <div className="flex flex-wrap gap-2 items-end"><label className="flex-1 text-sm">{tr('collectionName')}<Input value={name} onChange={e=>setName(e.target.value)} maxLength={100}/></label><Button variant="outline" size="sm" disabled={!name.trim()||mutate.isPending} onClick={()=>mutate.mutate('create')}>{tr('createCollection')}</Button></div>
    {saved&&<p role="status" className="text-sm">{saved}</p>}
    {(mutate.isError||categories.isError||playlists.isError)&&<p role="alert" className="text-sm text-destructive">{tr('error')}</p>}
  </section>;
}
