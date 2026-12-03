import { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { SortableVideoItem } from './SortableVideoItem';
import { PlaylistVideo, useReorderPlaylistVideos, useRemoveVideoFromPlaylist, useMarkVideoWatched, PlaylistProgress } from '@/features/playlists';
import { useAuth } from '@/features/auth/useAuth';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQueryClient } from '@tanstack/react-query';
import { playlistKeys } from '@/entities/playlist/playlist.keys';

interface SortableVideoListProps {
  playlistId: string;
  videos: PlaylistVideo[];
  progress: PlaylistProgress[];
  canEdit: boolean;
  isOrdered: boolean;
  progressAvailable?: boolean;
}

export function SortableVideoList({ playlistId, videos, progress, canEdit, isOrdered, progressAvailable = true }: SortableVideoListProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [optimisticItems, setOptimisticItems] = useState<PlaylistVideo[] | null>(null);
  const items = optimisticItems ?? videos;
  const [operation, setOperation] = useState<'reorder' | 'remove' | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const mutationLock = useRef(false);
  const queryClient = useQueryClient();
  const [removingVideoId, setRemovingVideoId] = useState<string | null>(null);
  const reorderMutation = useReorderPlaylistVideos();
  const removeMutation = useRemoveVideoFromPlaylist();
  const markWatchedMutation = useMarkVideoWatched();

  const busy = !!operation || refreshing || reorderMutation.isPending || removeMutation.isPending;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  async function refreshOrder() {
    await queryClient.invalidateQueries({ queryKey: playlistKeys.videos(playlistId) }, { throwOnError: true });
  }

  async function persist(kind: 'reorder' | 'remove', next: PlaylistVideo[], videoId?: string) {
    if (!canEdit || mutationLock.current || busy || failed) return;
    mutationLock.current = true;
    setOperation(kind);
    if (kind === 'reorder') setOptimisticItems(next);
    if (kind === 'remove') setRemovingVideoId(videoId ?? null);
    try {
      if (kind === 'remove' && videoId) {
        await removeMutation.mutateAsync({ playlistId, videoId });
      } else {
        await reorderMutation.mutateAsync({ playlistId, orderedVideoIds: next.map(item => item.video_id) });
      }
      await refreshOrder();
    } catch {
      // Reordering currently uses multiple writes: reconcile with the server, not a fictional atomic rollback.
      setFailed(true);
      try { await refreshOrder(); } catch { /* The explicit refresh action remains available. */ }
    } finally {
      setOptimisticItems(null);
      setRemovingVideoId(null);
      setOperation(null);
      mutationLock.current = false;
    }
  }

  function move(videoId: string, target: number) {
    const from = items.findIndex(item => item.video_id === videoId);
    if (from < 0 || target < 0 || target >= items.length || from === target) return;
    void persist('reorder', arrayMove(items, from, target));
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    move(String(active.id), items.findIndex(item => item.video_id === over.id));
  }

  function handleRemove(videoId: string) {
    void persist('remove', items.filter(item => item.video_id !== videoId), videoId);
  }

  async function recover() {
    if (mutationLock.current || busy) return;
    mutationLock.current = true;
    setRefreshing(true);
    try { await refreshOrder(); setFailed(false); }
    catch { setFailed(true); }
    finally { setRefreshing(false); mutationLock.current = false; }
  }

  const handleToggleWatched = (videoId: string, currentlyWatched: boolean) => {
    if (!user || !progressAvailable || markWatchedMutation.isPending) return;
    markWatchedMutation.mutate({
      playlistId,
      videoId,
      watched: !currentlyWatched,
    });
  };

  const getVideoProgress = (videoId: string) => {
    return progress.find(p => p.video_id === videoId);
  };

  // If can't edit, just render a static list
  if (!canEdit && !user) { // If not editable and not logged in, no progress tracking
    return (
      <div className="space-y-3">
        {videos.map((item, index) => (
          <SortableVideoItem
            key={item.video_id}
            item={item}
            index={index}
            isOrdered={isOrdered}
            canEdit={false}
            canTrackProgress={false}
            isWatched={false}
            isRemoving={false}
            onRemove={() => {}}
            onToggleWatched={() => {}}
          />
        ))}
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={items.map(item => item.video_id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="min-w-0 space-y-3">
          {canEdit && <div className="rounded-lg border border-border/30 bg-muted/30 p-3 text-sm text-muted-foreground"><p>{t("curationControls.hint")}</p>{busy && <p role="status" className="mt-1">{t("curationControls.saving")}</p>}{failed && <div role="alert" className="mt-2 flex flex-wrap items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" /><span className="min-w-0 flex-1">{t("curationControls.reconcile")}</span><Button variant="outline" className="min-h-11" disabled={busy} onClick={() => void recover()}>{t("common.retry")}</Button></div>}</div>}
          <div className="space-y-3" aria-busy={busy}>
          {items.map((item, index) => (
            <SortableVideoItem
              key={item.video_id}
              item={item}
              index={index}
              isOrdered={isOrdered}
              canEdit={canEdit}
              editingDisabled={busy || failed}
              canMoveUp={index > 0}
              canMoveDown={index < items.length - 1}
              onMoveUp={() => move(item.video_id, index - 1)}
              onMoveDown={() => move(item.video_id, index + 1)}
              canTrackProgress={!!user && progressAvailable}
              progressPending={markWatchedMutation.isPending}
              isWatched={getVideoProgress(item.video_id)?.watched || false}
              isRemoving={removingVideoId === item.video_id}
              onRemove={() => handleRemove(item.video_id)}
              onToggleWatched={() => handleToggleWatched(item.video_id, getVideoProgress(item.video_id)?.watched || false)}
            />
          ))}
          </div>
        </div>
      </SortableContext>
    </DndContext>
  );
}
