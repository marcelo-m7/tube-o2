import { describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { DeferredSection } from '@/components/layout/DeferredSection';
import { HomeCollectionsContent, HomeCollectionsPlaceholder } from './HomeCollectionsContent';

const usePlaylists=vi.hoisted(()=>vi.fn());
vi.mock('@/features/playlists/queries/usePlaylists',()=>({usePlaylists}));

describe('deferred home collections',()=>{
  it('does not request the collection rail until its visibility gate opens',()=>{
    let notify!:IntersectionObserverCallback;
    const observer={observe:vi.fn(),disconnect:vi.fn()} as unknown as IntersectionObserver;
    vi.stubGlobal('IntersectionObserver',class {
      constructor(callback:IntersectionObserverCallback){notify=callback;}
      observe=observer.observe;
      disconnect=observer.disconnect;
    });
    usePlaylists.mockReturnValue({data:[],isLoading:false,isPending:false,isError:false,refetch:vi.fn()});
    usePlaylists.mockClear();
    try {
      renderWithProviders(<DeferredSection placeholder={<HomeCollectionsPlaceholder/>}><HomeCollectionsContent/></DeferredSection>);
      expect(screen.getByRole('status')).toHaveAttribute('aria-busy','true');
      expect(usePlaylists).not.toHaveBeenCalled();
      act(()=>notify([{isIntersecting:true} as IntersectionObserverEntry],observer));
      expect(usePlaylists).toHaveBeenCalledWith({isPublic:true,onlyCollections:true,onlyWithVideos:true,limit:8});
      expect(screen.getByRole('status')).not.toHaveAttribute('aria-busy','true');
    } finally {vi.unstubAllGlobals();}
  });
});
