import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
