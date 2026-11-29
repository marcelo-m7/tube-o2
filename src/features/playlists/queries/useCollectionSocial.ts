import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { playlistKeys } from '@/entities/playlist/playlist.keys';
import { loadCollectionSocial, setCollectionFollow, requestCollectionEdit, decideCollectionRequest } from '@/entities/playlist/collectionSocial.api';
import { useAuth } from '@/features/auth/useAuth';

type Action = {type:'follow';following:boolean}|{type:'request'}|{type:'decide';requestId:string;status:'approved'|'rejected'|'cancelled'};
export function useCollectionSocial(playlistId: string) {
  const {user,loading}=useAuth();
  const client=useQueryClient();
  const query=useQuery({queryKey:playlistKeys.social(playlistId,user?.id ?? ''),queryFn:()=>loadCollectionSocial(playlistId,user!.id),enabled:!loading && !!user});
  const mutation=useMutation({mutationFn:async(action:Action)=>{
    if(!user) throw new Error('Sign in required');
    if(action.type==='follow') return setCollectionFollow(playlistId,user.id,action.following);
    if(action.type==='request') return requestCollectionEdit(playlistId,user.id);
    return decideCollectionRequest(action.requestId,user.id,action.status);
  },onSuccess:()=>client.invalidateQueries({queryKey:playlistKeys.all})});
  return {query,mutation,user};
}
