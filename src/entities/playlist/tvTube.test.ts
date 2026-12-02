import { describe, expect, it } from 'vitest';
import { groupTvCollections, tvArtwork, tvProgramRoute, withTvCoverUrl } from './tvTube';

const item = (id: string, season: number) => ({
  id, name: 'Série — Temporada ' + season, description: 'Comédia', is_public: true,
  is_ordered: false, course_code: null, unit_code: null, metadata: { section: 'tv-tube', series: 'Série', season },
});
describe('TV Tube collection grouping', () => {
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
