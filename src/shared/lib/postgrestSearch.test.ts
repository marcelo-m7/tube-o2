import { describe, expect, it } from 'vitest';
import { buildTextSearchFilter, quotePostgrestValue } from './postgrestSearch';

describe('PostgREST text search filters', () => {
  it('keeps reserved grammar characters inside a quoted value', () => {
    expect(buildTextSearchFilter(['title', 'channel_name'], '  cálculo, (I)  ')).toBe(
      'title.ilike."%cálculo, (I)%",channel_name.ilike."%cálculo, (I)%"',
    );
  });

  it('escapes quotes, backslashes and SQL LIKE wildcard characters', () => {
    expect(quotePostgrestValue('a"b\\c')).toBe('"a\\"b\\\\c"');
    expect(buildTextSearchFilter(['title'], '100%_')).toBe('title.ilike."%100\\\\%\\\\_%"');
  });

  it('does not generate a broad filter for whitespace-only input', () => {
    expect(buildTextSearchFilter(['title'], '   ')).toBe('');
  });
});
