import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { catalogOriginState, readCatalogOrigin, catalogReturnLabel, useCatalogReturn } from './useCatalogNavigation';

function ReturnProbe() {
  const { labelKey, ...link } = useCatalogReturn('/videos', 'videoDetails.backToCatalog');
  const location = useLocation();
  const navigationType = useNavigationType();
  return <><Link {...link}>{labelKey}</Link><span data-testid="location">{location.pathname + location.search}</span><span data-testid="navigation">{navigationType}</span></>;
}
describe('contextual catalog navigation', () => {
  const path = '/videos?query=Caf%C3%A9+%26+cinema&duration=15&view=details';
  it('preserves filters and validates local origin destinations', () => {
    const state = catalogOriginState({pathname:'/videos',search:path.slice('/videos'.length),hash:''}, 2);
    expect(readCatalogOrigin(state)).toEqual({path,index:2});
    for (const unsafe of ['https://example.com', '//example.com', '/auth', '/videos/item', '/playlists/item', '/\\example.com']) {
      expect(readCatalogOrigin({catalogOrigin:{path:unsafe,index:2}})).toBeUndefined();
    }
    expect(catalogReturnLabel('/tv-tube?view=films&q=cinema','fallback')).toBe('tvTube.backToFilms');
    expect(catalogReturnLabel('/playlists/c0d49b8f-59e1-4fa2-a7aa-5a4a59e78db9','fallback')).toBe('playlistDetails.sequenceBack');
  });
  it('uses the original history entry rather than pushing a new catalog visit', () => {
    const historyState = vi.spyOn(window.history,'state','get').mockReturnValue({idx:3});
    try {
      render(<MemoryRouter initialEntries={[path,{pathname:'/videos/item',state:{catalogOrigin:{path,index:2}}}]} initialIndex={1}><ReturnProbe /></MemoryRouter>);
      const back = screen.getByRole('link',{name:'videoDetails.backToCatalog'});
      expect(back).toHaveAttribute('href',path);
      fireEvent.click(back);
      expect(screen.getByTestId('location')).toHaveTextContent(path);
      expect(screen.getByTestId('navigation')).toHaveTextContent('POP');
    } finally { historyState.mockRestore(); }
  });
  it('keeps a safe catalog href when there is no adjacent history entry', () => {
    const historyState = vi.spyOn(window.history,'state','get').mockReturnValue({idx:0});
    try {
      render(<MemoryRouter initialEntries={[{pathname:'/videos/item',state:{catalogOrigin:{path,index:2}}}]}><ReturnProbe /></MemoryRouter>);
      fireEvent.click(screen.getByRole('link',{name:'videoDetails.backToCatalog'}));
      expect(screen.getByTestId('location')).toHaveTextContent(path);
      expect(screen.getByTestId('navigation')).toHaveTextContent('PUSH');
    } finally { historyState.mockRestore(); }
  });
  it('falls back to the default catalog on direct or shared links', () => {
    render(<MemoryRouter initialEntries={['/videos/item']}><ReturnProbe /></MemoryRouter>);
    expect(screen.getByRole('link',{name:'videoDetails.backToCatalog'})).toHaveAttribute('href','/videos');
  });
});
