import { describe, expect, it } from 'vitest';
import { categoryTone } from './categoryVisuals';
describe('category visual identity',()=>{
  it('keeps semantic categories distinct and pairs light and dark foregrounds',()=>{
    expect(categoryTone('memes-iconicos')).toContain('text-fuchsia-950');
    expect(categoryTone('memes-iconicos')).toContain('dark:text-fuchsia-100');
    expect(categoryTone('musica')).not.toBe(categoryTone('memes-iconicos'));
    expect(categoryTone(' TECNOLOGIA ')).toBe(categoryTone('tech'));
  });
  it('uses neutral tokens for unknown or untrusted slugs',()=>{
    for(const slug of [null,undefined,'','toString','__proto__','new-category']) expect(categoryTone(slug)).toBe('bg-muted text-foreground border-border');
  });
});
