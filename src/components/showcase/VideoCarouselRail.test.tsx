import { useEffect, type ComponentProps, type PropsWithChildren } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HomeHeroVideo } from '@/entities/home/home.types';
import { VideoCarouselRail } from './VideoCarouselRail';
import { AutoCarousel } from './AutoCarousel';

const api = vi.hoisted(() => ({
  scrollSnapList: vi.fn(() => [0, 1]),
  canScrollNext: vi.fn(() => true),
  scrollNext: vi.fn(),
  scrollTo: vi.fn(),
  on: vi.fn(),
  off: vi.fn(),
}));

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('./VideoShowcaseCard', () => ({ VideoShowcaseCard: ({ video }: { video: HomeHeroVideo }) => <span>{video.title}</span> }));
vi.mock('@/components/ui/carousel', () => ({
  Carousel: ({ setApi, opts: _opts, children, ...props }: PropsWithChildren<ComponentProps<'div'> & { setApi: (value: unknown) => void; opts: unknown }>) => {
    useEffect(() => { setApi(api); }, [setApi]);
    return <div role="region" {...props}>{children}</div>;
  },
  CarouselContent: ({ children }: PropsWithChildren) => <div>{children}</div>,
  CarouselItem: ({ children }: PropsWithChildren) => <div>{children}</div>,
  CarouselPrevious: () => null,
  CarouselNext: () => null,
}));

const videos: HomeHeroVideo[] = ['one', 'two'].map(id => ({
  id, slug: id, youtube_id: id, title: id, channel_name: 'Test', thumbnail_url: '',
  language: 'en', duration_seconds: 60, view_count: 0, favorites_count: 0,
  playlist_add_count: 0, category_name: null, category_slug: null, category_color: null,
  summary: null, semantic_tags: null,
}));

function renderRail() {
  return render(<VideoCarouselRail title="Discoveries" description="Explore" videos={videos} emptyMessage="Empty" actionLabel="All" onAction={() => {}} />);
}
function tick() { act(() => { vi.advanceTimersByTime(4500); }); }

describe('VideoCarouselRail autoplay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    api.canScrollNext.mockReturnValue(true);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('advances automatically, pauses on hover, resumes, and wraps at the end', () => {
    const { unmount } = renderRail();
    tick();
    expect(api.scrollNext).toHaveBeenCalledTimes(1);
    const rail = screen.getByRole('region', { name: 'Discoveries' });
    fireEvent.mouseEnter(rail);
    tick();
    expect(api.scrollNext).toHaveBeenCalledTimes(1);
    fireEvent.mouseLeave(rail);
    api.canScrollNext.mockReturnValue(false);
    tick();
    expect(api.scrollTo).toHaveBeenCalledWith(0);
    unmount();
  });

  it('supports explicit pause and resume', () => {
    const { unmount } = renderRail();
    fireEvent.click(screen.getByRole('button', { name: 'homeExhibition.carousel.pause' }));
    tick();
    expect(api.scrollNext).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'homeExhibition.carousel.resume' }));
    tick();
    expect(api.scrollNext).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('uses the collection-specific cadence and does not move a single item', () => {
    const { unmount } = render(<AutoCarousel title="Collections" itemCount={2} intervalMs={6500}><span>One</span><span>Two</span></AutoCarousel>);
    tick();
    expect(api.scrollNext).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(2000); });
    expect(api.scrollNext).toHaveBeenCalledTimes(1);
    unmount();
    api.scrollNext.mockClear();
    const single = render(<AutoCarousel title="Collection" itemCount={1}><span>One</span></AutoCarousel>);
    tick();
    expect(api.scrollNext).not.toHaveBeenCalled();
    single.unmount();
  });

  it('pauses during keyboard focus and when the document is hidden', () => {
    const { unmount } = renderRail();
    const rail = screen.getByRole('region', { name: 'Discoveries' });
    fireEvent.focus(rail);
    tick();
    expect(api.scrollNext).not.toHaveBeenCalled();
    fireEvent.blur(rail);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    fireEvent(document, new Event('visibilitychange'));
    tick();
    expect(api.scrollNext).not.toHaveBeenCalled();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    fireEvent(document, new Event('visibilitychange'));
    tick();
    expect(api.scrollNext).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('respects reduced motion', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    const { unmount } = renderRail();
    tick();
    expect(api.scrollNext).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'homeExhibition.carousel.pause' })).not.toBeInTheDocument();
    unmount();
  });
});
