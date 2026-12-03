import { describe, expect, it } from 'vitest';
import { availableTvGenres, availableTvCredits, tvEditorialCredits, readTvCredit, availableTvEditorialFacets, readTvYear, readTvCollectionFormat, readTvGenre, groupTvCollections, isDiaTvCollection, tvArtwork, tvProgramRoute, withTvCoverUrl } from './tvTube';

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

  it('combines explicit year, editorial format and genre without guessing missing dates', () => {
    const a = {...item('a',1),tags:['humor'],metadata:{...item('a',1).metadata,year:2024,collection_kind:'season'}};
    const b = {...item('b',2),tags:['humor'],metadata:{...item('b',2).metadata,year:'2024',collection_kind:'extras'}};
    const c = {...item('c',3),name:'Série 2024',metadata:{...item('c',3).metadata,collection_kind:'clips_and_compilations'}};
    const hidden = {...a,id:'hidden',is_public:false};
    const all = [a,b,c,hidden];
    expect(availableTvEditorialFacets(all)).toEqual({years:[['2024',2],['unknown',1]],formats:[['episodes',1],['extras',1],['clips',1]]});
    expect(groupTvCollections(all,'','comedy',{year:'2024',format:'extras'}).flatMap(g=>g.entries).map(x=>x.id)).toEqual(['b']);
    expect(groupTvCollections(all,'',undefined,{year:'unknown'}).flatMap(g=>g.entries).map(x=>x.id)).toEqual(['c']);
    expect(readTvYear('2024x')).toBeUndefined();
    expect(readTvCollectionFormat('invented')).toBeUndefined();
  });

  it('uses explicit programme credits, deduplicates names and ignores tags, guests and private collections', () => {
    const person = {name:'Lorelay Fox',role:'presenter',scope:'programme'};
    const a = {...item('a',1),metadata:{...item('a',1).metadata,year:2024,collection_kind:'season',editorial_people:[person,person,{name:'Guest',role:'guest',scope:'programme'},{name:'Episode host',role:'presenter',scope:'episode'}]}};
    const b = {...item('b',2),metadata:{...item('b',2).metadata,editorial_people:[{name:'Lorelay Fox',role:'panelist',scope:'programme'}]}};
    const c = {...item('c',3),tags:['Lorelay Fox']};
    expect(tvEditorialCredits(a)).toEqual(['Lorelay Fox']);
    expect(availableTvCredits([a,b,c,{...a,id:'hidden',is_public:false}])).toEqual([['Lorelay Fox',2]]);
    expect(groupTvCollections([a,b,c],'',undefined,{credit:'Lorelay Fox',year:'2024',format:'episodes'}).flatMap(g=>g.entries).map(x=>x.id)).toEqual(['a']);
    expect(groupTvCollections([a,b,c],'',undefined,{credit:'Guest'})).toEqual([]);
    expect(readTvCredit('  Nátaly Neri  ')).toBe('Nátaly Neri');
    expect(readTvCredit('')).toBeUndefined();
    expect(readTvCredit('x'.repeat(121))).toBeUndefined();
    expect(readTvCredit('A\u0000B')).toBeUndefined();
    expect(readTvCredit('A\u001fB')).toBeUndefined();
    expect(readTvCredit('A\u007fB')).toBeUndefined();
    expect(readTvCredit('A\nB')).toBeUndefined();
    expect(readTvCredit('x'.repeat(120))).toBe('x'.repeat(120));
  });

  it('discovers regular judges without treating guest judges or film credits as programme contributors', () => {
    const judge = {name:'Paola Carosella',role:'judge',scope:'programme'};
    const season = {...item('masterchef',1),metadata:{...item('masterchef',1).metadata,series:'MasterChef Brasil',year:2014,collection_kind:'season',editorial_people:[judge,judge,{name:'Guest judge',role:'judge',scope:'episode'},{name:'Guest',role:'guest',scope:'programme'},{name:'Producer',role:'producer',scope:'programme'}]}};
    const film = {...season,id:'film',metadata:{...season.metadata,format:'cinema'}};
    const privateSeason = {...season,id:'private',is_public:false};
    const curricular = {...season,id:'curricular',course_code:'TEST'};
    expect(tvEditorialCredits(season)).toEqual(['Paola Carosella']);
    expect(availableTvCredits([season,film,privateSeason,curricular])).toEqual([['Paola Carosella',1]]);
    expect(groupTvCollections([season,privateSeason,curricular],'',undefined,{credit:'Paola Carosella',year:'2014',format:'episodes'}).flatMap(g=>g.entries).map(x=>x.id)).toEqual(['masterchef']);
    expect(groupTvCollections([season],'',undefined,{credit:'Guest judge'})).toEqual([]);
  });

  it('creates a shareable program URL without losing accents or special characters', () => {
    const series = 'Comédia & TV / Brasil';
    const path = tvProgramRoute(series);
    expect(new URL(path, 'https://open2.tech').searchParams.get('program')).toBe(series);
    expect(tvProgramRoute('Ação')).not.toBe(tvProgramRoute('Acao'));
  });
  it('identifies only public non-academic DiaTV collections from explicit tags or the official source', () => {
    const tagged = { ...item('tagged', 1), tags: ['Brasil', ' DiaTV '] };
    const source = { ...item('source', 1), metadata: { ...item('source', 1).metadata, official_program_url: 'https://diatv.live/programas/engatilhadas?temporada=1' } };
    expect(isDiaTvCollection(tagged)).toBe(true);
    expect(isDiaTvCollection(source)).toBe(true);
    expect(isDiaTvCollection({ ...tagged, is_public: false })).toBe(false);
    expect(isDiaTvCollection({ ...tagged, is_ordered: true })).toBe(false);
    expect(isDiaTvCollection({ ...tagged, course_code: 'TEST' })).toBe(false);
    expect(isDiaTvCollection({ ...item('name', 1), name: 'DiaTV' })).toBe(false);
    expect(isDiaTvCollection({ ...source, metadata: { ...source.metadata, official_program_url: 'https://diatv.live.example/programas/engatilhadas' } })).toBe(false);
    expect(isDiaTvCollection({ ...source, metadata: { ...source.metadata, official_program_url: 'http://diatv.live/programas/engatilhadas' } })).toBe(false);
    const route = new URL(tvProgramRoute('Ação', 'diatv'), 'https://open2.tech');
    expect(route.searchParams.get('program')).toBe('Ação');
    expect(route.searchParams.get('universe')).toBe('diatv');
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
