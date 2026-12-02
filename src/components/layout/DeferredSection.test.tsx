import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { DeferredSection } from './DeferredSection';
describe('DeferredSection',()=>{
  it('mounts content immediately when IntersectionObserver is unavailable',()=>{
    vi.stubGlobal('IntersectionObserver',undefined);
    try {
      render(<DeferredSection><p>Discovery content</p></DeferredSection>);
      expect(screen.getByText('Discovery content')).toBeInTheDocument();
    } finally {vi.unstubAllGlobals();}
  });
});

it('keeps the placeholder and delays child effects until the section approaches the viewport',()=>{
  let notify!: IntersectionObserverCallback;
  const disconnect=vi.fn();
  const observe=vi.fn();
  const mount=vi.fn();
  const observer={observe,disconnect} as unknown as IntersectionObserver;
  vi.stubGlobal('IntersectionObserver',class {
    constructor(callback:IntersectionObserverCallback){notify=callback;}
    observe=observe;
    disconnect=disconnect;
  });
  function Content(){useEffect(()=>{mount();},[]);return <p>Collections ready</p>;}
  try {
    render(<DeferredSection placeholder={<p>Loading collections</p>}><Content/></DeferredSection>);
    expect(screen.getByText('Loading collections')).toBeInTheDocument();
    expect(mount).not.toHaveBeenCalled();
    act(()=>notify([{isIntersecting:false} as IntersectionObserverEntry],observer));
    expect(mount).not.toHaveBeenCalled();
    act(()=>notify([{isIntersecting:true} as IntersectionObserverEntry],observer));
    expect(screen.getByText('Collections ready')).toBeInTheDocument();
    expect(screen.queryByText('Loading collections')).not.toBeInTheDocument();
    expect(mount).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalled();
  } finally {vi.unstubAllGlobals();}
});
