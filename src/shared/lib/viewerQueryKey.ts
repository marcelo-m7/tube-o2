/** Append the viewer identity to RLS-sensitive query keys while retaining prefix invalidation. */
export function viewerQueryKey<T extends readonly unknown[]>(key: T, userId?: string | null) {
  return [...key, 'viewer', userId ?? null] as const;
}
