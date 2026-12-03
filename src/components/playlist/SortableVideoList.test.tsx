import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import type { PlaylistVideo } from '@/entities/playlist/playlist.types';
import { SortableVideoList } from './SortableVideoList';

const reorder = vi.fn();
const remove = vi.fn();
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({user:{id:'user-1'}}) }));
vi.mock('@/features/playlists', () => ({
  useReorderPlaylistVideos: () => ({mutateAsync:reorder,isPending:false}),
  useRemoveVideoFromPlaylist: () => ({mutateAsync:remove,isPending:false}),
  useMarkVideoWatched: () => ({mutate:vi.fn(),isPending:false}),
}));

const playlistId='c0d49b8f-59e1-4fa2-a7aa-5a4a59e78db9';
const videos = ['Alpha','Beta','Gamma'].map((title,index) => ({
  id:'row-'+index,playlist_id:playlistId,video_id:'video-'+index,position:index,
  video:{id:'video-'+index,slug:title.toLowerCase(),title,youtube_id:'fe7J3lW3B2Q',channel_name:'Test',duration_seconds:60,thumbnail_url:null}
})) as PlaylistVideo[];

function renderList(canEdit=true) {
  return renderWithProviders(<SortableVideoList playlistId={playlistId} videos={videos} progress={[]} canEdit={canEdit} isOrdered progressAvailable={false}/>,{route:'/playlists/'+playlistId});
}
beforeEach(() => {
  reorder.mockReset(); reorder.mockResolvedValue(undefined);
  remove.mockReset(); remove.mockResolvedValue(undefined);
});

describe('collection ordering controls', () => {
  it('moves an item by button and blocks impossible or concurrent operations', async () => {
    let finish!: () => void;
    reorder.mockReturnValue(new Promise<void>(resolve => {finish=resolve;}));
    renderList();
    const user=userEvent.setup();
    expect(screen.getByRole('button',{name:'Move Alpha up'})).toBeDisabled();
    expect(screen.getByRole('button',{name:'Move Gamma down'})).toBeDisabled();
    await user.click(screen.getByRole('button',{name:'Move Beta up'}));
    expect(reorder).toHaveBeenCalledWith({playlistId,orderedVideoIds:['video-1','video-0','video-2']});
    expect(screen.getAllByRole('heading',{level:3}).map(node=>node.textContent)).toEqual(['Beta','Alpha','Gamma']);
    expect(screen.getByRole('button',{name:'Move Alpha down'})).toBeDisabled();
    expect(screen.getByRole('button',{name:'Remove Gamma from collection'})).toBeDisabled();
    finish();
    await waitFor(()=>expect(screen.getByRole('button',{name:'Move Alpha down'})).toBeEnabled());
  });

  it('requires explicit removal confirmation and supports cancel', async () => {
    renderList();
    const user=userEvent.setup();
    const trigger=screen.getByRole('button',{name:'Remove Alpha from collection'});
    await user.click(trigger);
    let dialog=screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('not from the platform');
    await user.click(within(dialog).getByRole('button',{name:'Cancel'}));
    expect(remove).not.toHaveBeenCalled();
    await user.click(trigger);
    dialog=screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button',{name:'Remove from collection',exact:true}));
    await waitFor(()=>expect(remove).toHaveBeenCalledWith({playlistId,videoId:'video-0'}));
  });

  it('requires reconciliation after a failed reorder before another edit', async () => {
    reorder.mockRejectedValue(new Error('Partial write'));
    renderList();
    const user=userEvent.setup();
    await user.click(screen.getByRole('button',{name:'Move Beta up'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not all changes could be confirmed');
    expect(screen.getByRole('button',{name:'Move Beta up'})).toBeDisabled();
    await user.click(screen.getByRole('button',{name:'Try again'}));
    await waitFor(()=>expect(screen.getByRole('button',{name:'Move Beta up'})).toBeEnabled());
  });

  it('does not expose editor controls to viewers', () => {
    renderList(false);
    expect(screen.queryByRole('button',{name:'Move Beta up'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Remove Alpha from collection'})).not.toBeInTheDocument();
  });
});
