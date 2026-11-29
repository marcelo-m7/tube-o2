import { describe, expect, it } from 'vitest';
import { parseAppEnv } from './env';

const valid = { VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' };
describe('bootstrap environment', () => {
  it('returns only validated public configuration and allows local development', () => {
    expect(parseAppEnv({...valid, OTHER: 'ignored'})).toEqual(valid);
    expect(parseAppEnv({...valid,VITE_SUPABASE_URL:'http://localhost:54321'}).VITE_SUPABASE_URL).toBe('http://localhost:54321');
  });
  it('rejects missing, malformed or unsupported URLs without echoing input', () => {
    for(const url of [undefined, null, 42, '', 'not a URL', 'ftp://example.com', 'https://user:secret@example.com']) {
      expect(()=>parseAppEnv({...valid,VITE_SUPABASE_URL:url})).toThrow(/^Invalid VITE_SUPABASE_URL$/);
    }
  });
  it('rejects missing or blank publishable keys without leaking them', () => {
    for(const key of [undefined,null,42,'','  ']) {
      expect(()=>parseAppEnv({...valid,VITE_SUPABASE_PUBLISHABLE_KEY:key})).toThrow(/^Invalid VITE_SUPABASE_PUBLISHABLE_KEY$/);
    }
  });
});
