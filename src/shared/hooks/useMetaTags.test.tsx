import { afterEach, describe, expect, it } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useMetaTags } from './useMetaTags';
function Page() { useMetaTags({title: 'Tube O2', description: 'Internet culture'}); return null; }
let head = '';
let title = '';
describe('production canonical metadata', () => {
  afterEach(() => { cleanup(); document.head.innerHTML = head; document.title = title; });
  it('uses the new domain, strips contextual query strings, and avoids duplicated alternates', () => {
    head = document.head.innerHTML; title = document.title;
    const old = document.createElement('link');
    old.rel = 'alternate'; old.hreflang = 'pt-PT'; old.href = 'https://tube.open2.tech/';
    document.head.appendChild(old);
    render(<MemoryRouter initialEntries={['/videos/example?playlist=abc']}><Page /></MemoryRouter>);
    const expected = 'https://open2.tech/videos/example';
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(expected);
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(expected);
    expect(document.querySelectorAll('link[rel="alternate"][hreflang="pt-PT"]')).toHaveLength(1);
    expect(document.querySelector('link[hreflang="pt-PT"]')?.getAttribute('href')).toBe(expected);
  });
});
