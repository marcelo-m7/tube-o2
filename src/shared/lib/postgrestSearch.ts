/** Encode a literal value for the PostgREST logical-filter grammar. */
export function quotePostgrestValue(value: string): string {
  return '"' + value.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

/** Build substring filters without treating commas or parentheses as new clauses. */
export function buildTextSearchFilter(columns: readonly string[], search: string): string {
  const term = search.trim();
  if (!term) return '';
  // Escape SQL LIKE wildcards and backslashes. PostgREST also accepts * as a wildcard.
  const pattern = '%' + term.replace(/[\\%_]/g, '\\$&') + '%';
  const value = quotePostgrestValue(pattern);
  return columns.map((column) => column + '.ilike.' + value).join(',');
}
