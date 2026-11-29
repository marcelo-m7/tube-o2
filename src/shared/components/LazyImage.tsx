"use client";

import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { getReliableYouTubeThumbnailUrl } from '@/shared/lib/youtube';

interface LazyImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  fallbackClassName?: string;
  src: string;
  blurDataURL?: string;
  /** Optional explicit visibility gate; native lazy loading is the default. */
  observerOptions?: IntersectionObserverInit;
  fallbackSrc?: string;
  /** Retry the original source without responsive candidates before the placeholder. */
  retryOriginalOnResponsiveError?: boolean;
  onLoadComplete?: () => void;
  onErrorOccurred?: (error: Error) => void;
}

export function LazyImage(props: LazyImageProps) {
  const safeSrc = getReliableYouTubeThumbnailUrl(props.src, props.src);
  // Reset image state when the source or its fallback changes, not on unrelated renders.
  return <ImageContent key={JSON.stringify([safeSrc, props.fallbackSrc, props.srcSet])} {...props} src={safeSrc} />;
}

function ImageContent({
  src, alt, className, fallbackClassName, blurDataURL, observerOptions,
  fallbackSrc, onLoadComplete, onErrorOccurred, onLoad, onError,
  decoding = 'async', loading = 'lazy', fetchPriority, srcSet, sizes, retryOriginalOnResponsiveError = false, ...props
}: LazyImageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!observerOptions || loading === 'eager');
  const [imageSrc, setImageSrc] = useState(src);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [usingFallback, setUsingFallback] = useState(false);
  const [responsiveFailed, setResponsiveFailed] = useState(false);

  useEffect(() => {
    if (visible) return;
    if (loading === 'eager' || !observerOptions || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const target = containerRef.current;
    if (!target) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, observerOptions);
    observer.observe(target);
    return () => observer.disconnect();
  }, [visible, loading, observerOptions]);

  return (
    <div ref={containerRef} className={cn('relative overflow-hidden w-full h-full bg-muted', fallbackClassName)}>
      {blurDataURL && status === 'loading' && (
        <img src={blurDataURL} alt="" aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none filter blur-xl"
          style={{ filter: 'blur(10px)' }} />
      )}
      {!blurDataURL && status === 'loading' && (
        <Skeleton aria-hidden="true" className="absolute inset-0 w-full h-full" />
      )}
      {visible && status !== 'error' && (
        <img
          {...props}
          key={imageSrc + ':' + responsiveFailed}
          src={imageSrc}
          srcSet={usingFallback || responsiveFailed ? undefined : srcSet}
          sizes={usingFallback || responsiveFailed ? undefined : sizes}
          alt={alt}
          className={cn('w-full h-full object-cover', className)}
          decoding={decoding}
          loading={observerOptions && visible ? 'eager' : loading}
          fetchPriority={fetchPriority}
          onLoad={(event) => {
            setStatus('loaded');
            onLoad?.(event);
            onLoadComplete?.();
          }}
          onError={(event) => {
            onError?.(event);
            onErrorOccurred?.(new Error(`Failed to load image: ${imageSrc}`));
            if (retryOriginalOnResponsiveError && srcSet && !usingFallback && !responsiveFailed) {
              setResponsiveFailed(true);
              setStatus('loading');
            } else if (fallbackSrc && !usingFallback && imageSrc !== fallbackSrc) {
              setUsingFallback(true);
              setStatus('loading');
              setImageSrc(fallbackSrc);
            } else {
              setStatus('error');
            }
          }}
        />
      )}
      {status === 'error' && alt && (
        <div role="img" aria-label={alt} className="absolute inset-0 flex items-center justify-center bg-muted text-muted-foreground text-sm p-4 text-center">
          <span aria-hidden="true" className="line-clamp-2">{alt}</span>
        </div>
      )}
    </div>
  );
}
