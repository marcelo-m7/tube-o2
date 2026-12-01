import { describe, expect, it } from 'vitest';
import { availableTvGenres, groupTvCollections, readTvGenre, tvCoverPath, tvProgramRoute } from './tvTube';

const item = (id: string, season: number) => ({
  id, name: 'Série — Temporada ' + season, description: 'Comédia', is_public: true,
  is_ordered: false, course_code: null, unit_code: null, metadata: { section: 'tv-tube', series: 'Série', season },
});
describe('TV Tube collection grouping', () => {
  it('uses overlapping editorial tags and combines genres with search without including private collections', () => {
    const food = { ...item('food', 1), tags: ['Gastronomia', 'reality'], name: 'Cozinha' };
    const comedy = { ...item('comedy', 2), tags: ['Comédia', 'webnovela'] };
    const hidden = { ...food, id: 'hidden', is_public: false };
    const items = [food, comedy, hidden];
    expect(availableTvGenres(items)).toEqual([
      { genre: 'reality', count: 1 }, { genre: 'food', count: 1 },
      { genre: 'comedy', count: 1 }, { genre: 'fiction', count: 1 },
    ]);
    expect(groupTvCollections(items, 'cozinha', 'food')[0].entries.map(x => x.id)).toEqual(['food']);
    expect(groupTvCollections(items, 'webnovela', 'comedy')[0].entries.map(x => x.id)).toEqual(['comedy']);
    expect(groupTvCollections(items, 'cozinha', 'comedy')).toEqual([]);
    expect(readTvGenre('unknown')).toBeUndefined();
  });

  it('creates a shareable program URL without losing accents or special characters', () => {
    const series = 'Comédia & TV / Brasil';
    const path = tvProgramRoute(series);
    expect(new URL(path, 'https://open2.tech').searchParams.get('program')).toBe(series);
    expect(tvProgramRoute('Ação')).not.toBe(tvProgramRoute('Acao'));
  });
  it('only includes explicitly marked public cultural collections and sorts seasons', () => {
    const a = item('a', 2);
    const b = item('b', 1);
    expect(groupTvCollections([a,b,{ ...item('c', 3), is_public: false },{ ...item('d', 4), course_code: 'TEST' },{ ...item('e', 5), metadata: { ...a.metadata, section: 'other' } }], 'comedia')[0].entries.map(x => x.id)).toEqual(['b','a']);
  });
  it('rejects cover paths that belong to another collection', () => {
    const id = 'a0a00000-0000-0000-0000-000000000001';
    const base = item(id, 1);
    const path = id + '/a0a00000-0000-0000-0000-000000000002.webp';
    expect(tvCoverPath({ ...base, metadata: { ...base.metadata, tv_cover: { status: 'ready', path } } })).toBe(path);
    expect(tvCoverPath({ ...base, metadata: { ...base.metadata, tv_cover: { status: 'ready', path: 'https://example.org/a.webp' } } })).toBeUndefined();
  });
});
