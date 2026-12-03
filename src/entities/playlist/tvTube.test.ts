import { describe, expect, it } from 'vitest';
import { availableTvGenres, readTvGenre, groupTvCollections, tvArtwork, tvProgramRoute, withTvCoverUrl } from './tvTube';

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

  it('discovers nostalgia by explicit editorial theme without leaking private, learning or film collections', () => {
    const nostalgic = { ...item('nostalgic', 1), metadata: { ...item('nostalgic', 1).metadata, editorial_theme: 'nostalgia-anos-2000' } };
    const items = [nostalgic, { ...nostalgic, id: 'hidden', is_public: false }, { ...nostalgic, id: 'learning', is_ordered: true }, { ...nostalgic, id: 'film', metadata: { ...nostalgic.metadata, format: 'cinema' } }, { ...item('unrelated', 2), tags: ['nostalgia'] }];
    expect(readTvGenre('nostalgia')).toBe('nostalgia');
    expect(availableTvGenres(items)).toContainEqual({ genre: 'nostalgia', count: 1 });
    expect(groupTvCollections(items, '', 'nostalgia').flatMap(group => group.entries).map(x => x.id)).toEqual(['nostalgic']);
    expect(groupTvCollections(items, 'inexistente', 'nostalgia')).toEqual([]);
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
  it('uses a public HTTPS cover and keeps the original thumbnail as fallback', () => {
    const base = { ...item('a', 1), thumbnail_url: 'https://images.example/original.png' };
    const cover = 'https://images.example/cover.png';
    const metadata = withTvCoverUrl(base.metadata, cover);
    expect(metadata).toEqual({ ...base.metadata, tv_cover_url: cover });
    expect(tvArtwork({ ...base, metadata })).toEqual({ src: cover, fallbackSrc: base.thumbnail_url });
    expect(withTvCoverUrl(metadata, '')).toEqual(base.metadata);
  });

  it.each(['http://example.org/cover.png', 'javascript:alert(1)', '//example.org/cover.png', 'https://user:pass@example.org/cover.png'])(
    'falls back to the thumbnail for an invalid cover (%s)',
    cover => {
      const base = item('a', 1);
      const thumb = 'https://images.example/original.png';
      expect(tvArtwork({ metadata: { ...base.metadata, tv_cover_url: cover }, thumbnail_url: thumb }).src).toBe(thumb);
    },
  );
});
