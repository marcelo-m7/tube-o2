import type { VideoSubmissionAssignment } from '@/entities/video_submission/video_submission.types';
export type AutomaticAssignment={id:string;playlistId:string};
export function getCreatedAutomaticAssignment(assignment?:VideoSubmissionAssignment):AutomaticAssignment|undefined {
  if(assignment?.persisted?.created!==true||!assignment.persisted.id||!assignment.assignedPlaylistId)return undefined;
  return {id:assignment.persisted.id,playlistId:assignment.assignedPlaylistId};
}
export function prioritizeCollections<T extends {id:string;name:string}>(editable:T[],candidateIds:string[]):T[] {
  const rank=(id:string)=>{const i=candidateIds.indexOf(id);return i<0?Number.MAX_SAFE_INTEGER:i;};
  return [...editable].sort((a,b)=>rank(a.id)-rank(b.id)||a.name.localeCompare(b.name));
}
