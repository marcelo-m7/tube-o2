import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LazyImage } from './LazyImage';

const src = 'https://example.com/test.jpg';
const fallback = '/placeholder.png';

describe('LazyImage', () => {
  it('exposes the source immediately with native lazy loading and async decoding', () => {
    render(<LazyImage src={src} alt="Test" />);
    const img = screen.getByRole('img', { name: 'Test' });
    expect(img).toHaveAttribute('src', src);
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('decoding', 'async');
  });

  it('does not defer a priority image behind an observer', () => {
    render(<LazyImage src={src} alt="Hero" loading="eager" fetchPriority="high" observerOptions={{ rootMargin: '0px' }} />);
    const img = screen.getByRole('img', { name: 'Hero' });
    expect(img).toHaveAttribute('loading', 'eager');
    expect(img).toHaveAttribute('fetchpriority', 'high');
  });

  it('calls both native and component load callbacks and removes the blur placeholder', () => {
    const onLoad = vi.fn();
    const onLoadComplete = vi.fn();
    const { container } = render(<LazyImage src={src} alt="Test" blurDataURL="/blur.jpg" onLoad={onLoad} onLoadComplete={onLoadComplete} />);
    expect(container.querySelector('img[src="/blur.jpg"]')).toHaveAttribute('aria-hidden', 'true');
    fireEvent.load(screen.getByRole('img', { name: 'Test' }));
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(onLoadComplete).toHaveBeenCalledTimes(1);
    expect(container.querySelector('img[src="/blur.jpg"]')).not.toBeInTheDocument();
  });

  it('tries a fallback once, drops the failed responsive sources, and exposes a final accessible placeholder', () => {
    const onError = vi.fn();
    const onErrorOccurred = vi.fn();
    render(<LazyImage src={src} alt="Test" srcSet="/broken-large.jpg 2x" fallbackSrc={fallback} onError={onError} onErrorOccurred={onErrorOccurred} />);
    fireEvent.error(screen.getByRole('img', { name: 'Test' }));
    const replacement = screen.getByRole('img', { name: 'Test' });
    expect(replacement).toHaveAttribute('src', fallback);
    expect(replacement).not.toHaveAttribute('srcset');
    fireEvent.error(replacement);
    expect(screen.getByRole('img', { name: 'Test' }).tagName).toBe('DIV');
    expect(onError).toHaveBeenCalledTimes(2);
    expect(onErrorOccurred).toHaveBeenCalledTimes(2);
  });

  it('can retry the original image before using the final fallback', () => {
    render(<LazyImage src={src} alt="Responsive" srcSet="/small.jpg 320w" sizes="160px" retryOriginalOnResponsiveError fallbackSrc={fallback} />);
    fireEvent.error(screen.getByRole('img', { name: 'Responsive' }));
    const retry = screen.getByRole('img', { name: 'Responsive' });
    expect(retry).toHaveAttribute('src', src);
    expect(retry).not.toHaveAttribute('srcset');
    fireEvent.error(retry);
    expect(screen.getByRole('img', { name: 'Responsive' })).toHaveAttribute('src', fallback);
  });

  it('resets a failed image when its source changes', () => {
    const { rerender } = render(<LazyImage src={src} alt="Test" />);
    fireEvent.error(screen.getByRole('img', { name: 'Test' }));
    rerender(<LazyImage src="/new.jpg" alt="Test" />);
    expect(screen.getByRole('img', { name: 'Test' })).toHaveAttribute('src', '/new.jpg');
  });

  it('keeps the fallback when unrelated props change', () => {
    const { rerender } = render(<LazyImage src={src} alt="Test" fallbackSrc={fallback} />);
    fireEvent.error(screen.getByRole('img', { name: 'Test' }));
    rerender(<LazyImage src={src} alt="Updated title" fallbackSrc={fallback} />);
    expect(screen.getByRole('img', { name: 'Updated title' })).toHaveAttribute('src', fallback);
  });

  it('loads public artwork without rewriting its filename and retains the original fallback', () => {
    const cover = 'https://covers.example/posters/maxresdefault.jpg?signature=ABC';
    render(<LazyImage src={cover} alt="Public poster" fallbackSrc="/original.svg" />);
    const image = screen.getByRole('img', { name: 'Public poster' });
    expect(image).toHaveAttribute('src', cover);
    fireEvent.error(image);
    expect(screen.getByRole('img', { name: 'Public poster' })).toHaveAttribute('src', '/original.svg');
  });

  it('preserves custom wrapper and image classes', () => {
    const { container } = render(<LazyImage src={src} alt="Test" fallbackClassName="h-64 w-64" className="object-contain" />);
    expect(container.firstChild).toHaveClass('h-64', 'w-64');
    expect(screen.getByRole('img', { name: 'Test' })).toHaveClass('object-contain');
  });
});
