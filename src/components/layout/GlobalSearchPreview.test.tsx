import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { Command, CommandList } from '@/components/ui/command';
import { GlobalSearchPreview } from './GlobalSearchPreview';

const mocks = vi.hoisted(() => ({ videos: vi.fn(), collections: vi.fn() }));
vi.mock('@/features/videos/queries/useVideos', () => ({ useVideos: mocks.videos }));
vi.mock('@/features/playlists/queries/usePlaylists', () => ({ usePlaylists: mocks.collections }));

beforeEach(() => {
  vi.clearAllMocks();
  if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = vi.fn();
  mocks.videos.mockReturnValue({ data: [
    { id:'a', slug:'classic-video', title:'Classic comedy', youtube_id:'abc123DEF45', channel_name:'Classic TV' },
    { id:'b', slug:'second', title:'Second comedy', youtube_id:'abc123DEF46', channel_name:'Classic TV' },
  ], isLoading:false, isError:false });
  mocks.collections.mockReturnValue({ data: [
    { id:'public', name:'Classic collection', is_public:true, is_ordered:false },
    { id:'private', name:'Private collection', is_public:false, is_ordered:false },
    { id:'learning', name:'Learning path', is_public:true, is_ordered:true },
  ], isPending:false, isError:false });
});

describe('global search previews', () => {
  it('delays bounded public searches and navigates to real matches', async () => {
    const select = vi.fn();
    renderWithProviders(<Command shouldFilter={false}><CommandList><GlobalSearchPreview term="classic" onSelect={select} /></CommandList></Command>);
    expect(mocks.videos).toHaveBeenCalledWith(expect.objectContaining({ enabled:false }));
    expect(screen.queryByText('Classic comedy')).not.toBeInTheDocument();
    await waitFor(() => expect(mocks.videos).toHaveBeenCalledWith(expect.objectContaining({ enabled:true, searchQuery:'classic', limit:6, projection:'card' })));
    expect(mocks.collections).toHaveBeenCalledWith(expect.objectContaining({ enabled:true, isPublic:true, onlyCollections:true, limit:3 }));
    fireEvent.click(screen.getByRole('option', {name:/Classic comedy/}));
    expect(select).toHaveBeenCalledWith('/videos/classic-video');
    fireEvent.click(screen.getByRole('option', {name:'Classic TV'}));
    expect(select).toHaveBeenCalledWith('/videos?channel=Classic+TV');
    fireEvent.click(screen.getByRole('option', {name:'Classic collection'}));
    expect(select).toHaveBeenCalledWith('/playlists/public');
    expect(screen.queryByText('Private collection')).not.toBeInTheDocument();
    expect(screen.queryByText('Learning path')).not.toBeInTheDocument();
  });

  it('does not describe a failed preview as an empty catalog', async () => {
    mocks.videos.mockReturnValue({ data:undefined, isLoading:false, isError:true });
    mocks.collections.mockReturnValue({ data:[], isPending:false, isError:false });
    renderWithProviders(<Command shouldFilter={false}><CommandList><GlobalSearchPreview term="classic" onSelect={vi.fn()} /></CommandList></Command>);
    expect(await screen.findByText('Preview unavailable. You can still search the catalog.')).toBeInTheDocument();
    expect(screen.queryByText('No preview matches. Try searching a catalog.')).not.toBeInTheDocument();
  });
});
