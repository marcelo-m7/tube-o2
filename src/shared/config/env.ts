export interface AppEnv {
  VITE_SUPABASE_URL: string;
  VITE_SUPABASE_PUBLISHABLE_KEY: string;
}

/** Validate the two public bootstrap values without loading the form validation library. */
export function parseAppEnv(env: Record<string, unknown>): AppEnv {
  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (typeof url !== 'string') throw new Error('Invalid VITE_SUPABASE_URL');
  try {
    const parsed = new URL(url);
    if (!['https:', 'http:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) throw new Error();
  } catch {
    throw new Error('Invalid VITE_SUPABASE_URL');
  }
  if (typeof key !== 'string' || !key.trim()) throw new Error('Invalid VITE_SUPABASE_PUBLISHABLE_KEY');
  return { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key };
}

export function getEnv(): AppEnv {
  return parseAppEnv(import.meta.env);
}
