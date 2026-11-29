import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import NotFound from './NotFound';
vi.mock('@/components/layout/Header',()=>({Header:()=>null}));
vi.mock('@/components/layout/Footer',()=>({Footer:()=>null}));
vi.mock('@/features/videos/components/ChaosDiscovery',()=>({ChaosDiscovery:()=> <section aria-label="Chaos mode" />}));
describe('NotFound recovery',()=>{
  it('offers valid discovery routes without automatically navigating',()=>{
    renderWithProviders(<NotFound/>,{route:'/not-a-real-route'});
    expect(screen.getByRole('heading',{level:1})).toBeInTheDocument();
    expect(screen.getByRole('link',{name:'Explore videos'})).toHaveAttribute('href','/videos');
    expect(screen.getByRole('link',{name:'Explore collections'})).toHaveAttribute('href','/playlists?type=collection');
    expect(screen.getByRole('link',{name:'Return to Home'})).toHaveAttribute('href','/');
    expect(screen.getByRole('region',{name:'Chaos mode'})).toBeInTheDocument();
  });
});
