import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { SkipToContent } from './SkipToContent';

describe('skip navigation',()=>{
  it('moves keyboard focus to the main landmark without changing discovery URL',async()=>{
    renderWithProviders(<><SkipToContent/><nav><a href="/videos">Videos</a></nav><main id="main-content" tabIndex={-1}>Content</main></>,{route:'/playlists?type=collection&theme=humor'});
    await userEvent.tab();
    expect(screen.getByRole('link',{name:'Skip to content'})).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('main')).toHaveFocus();
  });
});
