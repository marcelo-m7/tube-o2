import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, useNavigate } from 'react-router-dom';
import ScrollToTop from './ScrollToTop';

let y = 0;
const originalY = Object.getOwnPropertyDescriptor(window, 'scrollY');
const originalHeight = Object.getOwnPropertyDescriptor(document.documentElement, 'scrollHeight');

function Navigation() {
  const navigate = useNavigate();
  return <>
    <ScrollToTop />
    <Link to="/videos?q=music">Catalog filter</Link>
    <Link replace to="/videos?q=cinema">Replace filter</Link>
    <Link to="/videos/film">Watch</Link>
    <button onClick={() => navigate(-1)}>Back</button>
    <button onClick={() => navigate(1)}>Forward</button>
  </>;
}

beforeEach(() => {
  y = 0;
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => y });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 });
  vi.spyOn(window, 'scrollTo').mockImplementation(((_x: number, next: number) => { y = next; }) as typeof window.scrollTo);
});

afterEach(() => {
  vi.restoreAllMocks();
  if (originalY) Object.defineProperty(window, 'scrollY', originalY);
  else Reflect.deleteProperty(window, 'scrollY');
  if (originalHeight) Object.defineProperty(document.documentElement, 'scrollHeight', originalHeight);
  else Reflect.deleteProperty(document.documentElement, 'scrollHeight');
});

function scrollTo(next: number) {
  y = next;
  fireEvent.scroll(window);
}

describe('catalog history scroll', () => {
  it('restores separate back and forward history positions while new paths start at the top', () => {
    render(<MemoryRouter initialEntries={['/videos']}><Navigation /></MemoryRouter>);
    scrollTo(850);
    fireEvent.click(screen.getByText('Watch'));
    expect(y).toBe(0);
    scrollTo(125);
    fireEvent.click(screen.getByText('Back'));
    expect(y).toBe(850);
    fireEvent.click(screen.getByText('Forward'));
    expect(y).toBe(125);
  });

  it('does not reset scroll when applying URL filters on the same route', () => {
    render(<MemoryRouter initialEntries={['/videos']}><Navigation /></MemoryRouter>);
    scrollTo(450);
    fireEvent.click(screen.getByText('Catalog filter'));
    expect(y).toBe(450);
    fireEvent.click(screen.getByText('Watch'));
    expect(y).toBe(0);
    fireEvent.click(screen.getByText('Back'));
    expect(y).toBe(450);
  });

  it('restores distinct scroll positions for back and forward between filters on the same path', () => {
    render(<MemoryRouter initialEntries={['/videos']}><Navigation /></MemoryRouter>);
    scrollTo(450);
    fireEvent.click(screen.getByText('Catalog filter'));
    expect(y).toBe(450);
    scrollTo(900);
    fireEvent.click(screen.getByText('Back'));
    expect(y).toBe(450);
    fireEvent.click(screen.getByText('Forward'));
    expect(y).toBe(900);
  });

  it('keeps the viewport for a replaced filter, including after returning from a detail page', () => {
    render(<MemoryRouter initialEntries={['/videos']}><Navigation /></MemoryRouter>);
    scrollTo(500);
    fireEvent.click(screen.getByText('Replace filter'));
    expect(y).toBe(500);
    fireEvent.click(screen.getByText('Watch'));
    expect(y).toBe(0);
    fireEvent.click(screen.getByText('Back'));
    expect(y).toBe(500);
  });

  it('does not fight user scrolling while waiting for the catalog to expand', () => {
    vi.useFakeTimers();
    try {
      render(<MemoryRouter initialEntries={['/videos']}><Navigation /></MemoryRouter>);
      scrollTo(850);
      fireEvent.click(screen.getByText('Watch'));
      Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: window.innerHeight });
      fireEvent.click(screen.getByText('Back'));
      fireEvent.wheel(window);
      scrollTo(50);
      Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 });
      vi.runAllTimers();
      expect(y).toBe(50);
    } finally {
      vi.useRealTimers();
    }
  });
});
