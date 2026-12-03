import { describe, expect, it } from 'vitest';
import type { PlaylistVideo } from '@/entities/playlist/playlist.types';
import { groupFilmEntries, filmShelfLimit, selectFeaturedFilm, resumableFilms, availableFilmThemes, readFilmTheme, type FilmCollection } from './filmCatalog';

const collection=(id:string,name:string,kind='feature_film_collection'): FilmCollection=>({id,name,description:null,metadata:{section:'tv-tube',format:'cinema',collection_kind:kind},is_public:true,is_ordered:false,course_code:null,unit_code:null});
const row=(playlist_id:string,id:string,title:string,youtube_id=id): Pick<PlaylistVideo,'playlist_id'|'video'>=>({playlist_id,video:{id,title,youtube_id,slug:null,thumbnail_url:null,channel_name:null,duration_seconds:null}});
describe('film shelves',()=>{
  const feature=collection('a','Café classics');
  const short=collection('b','Short archive','short_film_collection');
  it('groups actual formats and deduplicates titles and source IDs without removing unique films',()=>{
    const result=groupFilmEntries([feature,short],[row('a','1','First','source1'),row('a','2','Second'),row('b','1','First','source1'),row('b','3','Duplicate source','source1'),row('b','4','Short')]);
    expect(result.count).toBe(3);
    expect(result.groups.get('features')?.map(x=>x.video.id)).toEqual(['1','2']);
    expect(result.groups.get('shorts')?.map(x=>x.video.id)).toEqual(['4']);
  });
  it('matches accent-insensitive titles or alternate collection names before deduplication',()=>{
    const rows=[row('a','1','First'),row('b','1','First')];
    expect(groupFilmEntries([feature,short],rows,'cafe').groups.get('features')?.length).toBe(1);
    expect(groupFilmEntries([feature,short],rows,'short archive').groups.get('shorts')?.[0].collection.id).toBe('b');
  });
  it('keeps the complete catalog available beyond the shelf preview and excludes nonpublic/nonfilm items',()=>{
    const privateCollection={...feature,id:'private',is_public:false};
    const series={...feature,id:'show',metadata:{section:'tv-tube'}};
    const rows=Array.from({length:filmShelfLimit+5},(_,i)=>row('a',String(i),'Film '+i));
    const result=groupFilmEntries([feature,privateCollection,series],[...rows,row('private','x','Private'),row('show','y','Show')]);
    expect(result.count).toBe(filmShelfLimit+5);
  });
});

it('selects a stable editorial highlight with real artwork and omits tiny catalogs',()=>{
  const feature=collection('a','Cinema');
  const short=collection('b','Shorts','short_film_collection');
  const a=row('a','1','First');
  const b=row('a','2','Second');
  const c=row('b','3','Third');
  const illustrated={...b,video:{...b.video!,thumbnail_url:'https://example.com/film.jpg'}};
  expect(selectFeaturedFilm(groupFilmEntries([feature],[a,b]).groups)).toBeUndefined();
  expect(selectFeaturedFilm(groupFilmEntries([feature,short],[a,illustrated,c]).groups)?.video.id).toBe('2');
});

describe('film playback resume',()=>{
  const feature=collection('a','Cinema');
  const short=collection('b','Shorts','short_film_collection');
  const rows=[row('a','1','First','source1'),row('b','2','Second','source2')];
  const saved=(id:string,youtubeId:string,position:number,updatedAt:number)=>({id,youtubeId,title:'Stored title',position,duration:200,updatedAt});
  it('uses current titles and collection context in most-recent-first order',()=>{
    const result=resumableFilms(groupFilmEntries([feature,short],rows).groups,[saved('1','source1',40,1),saved('2','source2',80,2),saved('removed','missing',50,3)]);
    expect(result.map(item=>[item.video.title,item.collection.id,item.position])).toEqual([['Second','b',80],['First','a',40]]);
  });
  it('ignores mismatched sources, invalid positions and films shorter than the saved timestamp',()=>{
    const shortened={...rows[1],video:{...rows[1].video!,duration_seconds:60}};
    const groups=groupFilmEntries([feature,short],[rows[0],shortened]).groups;
    expect(resumableFilms(groups,[saved('1','oldsource',40,1),saved('2','source2',80,2),saved('1','source1',200,3),saved('1','source1',NaN,4),saved('1','source1',10.5,5)])).toEqual([]);
  });
  it('bounds the shelf to six distinct recent entries',()=>{
    const films=Array.from({length:8},(_,i)=>row('a',String(i),'Film '+i));
    const history=films.map((film,i)=>saved(film.video!.id,film.video!.youtube_id,40,i));
    const groups=groupFilmEntries([feature],films).groups;
    expect(resumableFilms(groups,[...history,history[7]]).map(x=>x.video.id)).toEqual(['7','6','5','4','3','2']);
  });
});

describe('editorial film themes',()=>{
  const comedy={...collection('a','Café classics'),tags:['Comédia','Cinema brasileiro']};
  const indie={...collection('b','Indie archive'),tags:['Cinema independente','Drama']};
  const docs=collection('c','Archive','documentary_collection');
  const rows=[row('a','1','First'),row('a','2','Second'),row('b','1','First'),row('b','3','Third'),row('c','4','Fourth')];
  it('exposes only supported populated themes with deduplicated counts',()=>{
    expect(availableFilmThemes([comedy,indie,docs],rows)).toEqual([
      {theme:'comedy',count:2},{theme:'drama',count:2},{theme:'brazilian',count:2},{theme:'independent',count:2},{theme:'documentary',count:1}
    ]);
    expect(readFilmTheme('invalid')).toBeUndefined();
  });
  it('combines search and theme before deduplication and preserves the matching source collection',()=>{
    const result=groupFilmEntries([comedy,indie,docs],rows,'first','independent');
    expect(result.groups.get('features')?.map(x=>x.collection.id)).toEqual(['b']);
    expect(groupFilmEntries([comedy,indie],rows,'second','drama').count).toBe(0);
  });
  it('does not infer genres from title text or generic cinema tags',()=>{
    const unknown={...collection('x','Drama collection'),tags:['cinema']};
    expect(availableFilmThemes([unknown],[row('x','1','Comedy drama')])).toEqual([]);
  });
});


describe('individual film metadata', () => {
  const mixed: FilmCollection = {
    ...collection('mixed', 'Mixed cinema', 'film_collection'),
    tags: ['documentario'],
    metadata: {
      section: 'tv-tube', format: 'cinema', collection_kind: 'film_collection',
      source_evidence_by_video: {
        feature: { film_kind: 'feature', director: 'João Pedro', production_year: 2022 },
        short: { film_kind: 'short', director: 'Ana Silva', production_year: 2023 },
        doc: { film_kind: 'documentary', director: 'Diana Andringa', production_year: 2019 },
        unknown: { film_kind: 'unrecognised', production_year: '2021' },
      },
    },
  };
  const rows = [
    row('mixed', 'a', 'First', 'feature'),
    row('mixed', 'b', 'Second', 'short'),
    row('mixed', 'c', 'Third', 'doc'),
    row('mixed', 'd', 'Fourth', 'unknown'),
  ];

  it('classifies by the individual work and preserves the collection fallback', () => {
    const result = groupFilmEntries([mixed], rows);
    expect(result.groups.get('features')?.map(x => x.video.id)).toEqual(['a']);
    expect(result.groups.get('shorts')?.map(x => x.video.id)).toEqual(['b']);
    expect(result.groups.get('documentaries')?.map(x => x.video.id)).toEqual(['c']);
    expect(result.groups.get('otherFilms')?.map(x => x.video.id)).toEqual(['d']);
  });

  it('searches accent-insensitive director names and numeric production years without using upload dates', () => {
    expect(groupFilmEntries([mixed], rows, 'joao pedro').count).toBe(1);
    expect(groupFilmEntries([mixed], rows, '2019').groups.get('documentaries')?.[0].video.id).toBe('c');
    expect(groupFilmEntries([mixed], rows, '2021').count).toBe(0);
  });

  it('does not classify explicitly identified fiction as documentary even in a mixed collection', () => {
    const result = groupFilmEntries([mixed], rows, '', 'documentary');
    expect(result.count).toBe(2);
    expect(result.groups.get('documentaries')?.map(x => x.video.id)).toEqual(['c']);
    expect(result.groups.get('features')).toBeUndefined();
    expect(result.groups.get('shorts')).toBeUndefined();
    expect(availableFilmThemes([mixed], rows)).toContainEqual({ theme: 'documentary', count: 2 });
    const untagged = { ...mixed, tags: [] };
    expect(groupFilmEntries([untagged], rows, '', 'documentary').count).toBe(1);
  });
});

describe('alternative film formats', () => {
  it('keeps explicitly identified pilots, tests, stage fiction and medium-length films separate from shorts', () => {
    const archive: FilmCollection = {
      ...collection('a', 'Animation archive', 'short_film_collection'),
      tags: ['documentario'],
      metadata: {
        section: 'tv-tube', format: 'cinema', collection_kind: 'short_film_collection',
        source_evidence_by_video: {
          pilot: { film_kind: 'pilot' },
          demo: { film_kind: 'animation_test' },
          medium: { film_kind: 'medium' },
          stage: { film_kind: 'stage_fiction' },
          unknown: { film_kind: 'unrecognised' },
        },
      },
    };
    const rows = ['pilot', 'demo', 'medium', 'stage', 'unknown'].map(id => row('a', id, id));
    const result = groupFilmEntries([archive], rows);
    expect(result.count).toBe(5);
    expect(result.groups.get('otherFilms')?.map(x => x.video.id)).toEqual(['pilot', 'demo', 'medium', 'stage']);
    expect(result.groups.get('shorts')?.map(x => x.video.id)).toEqual(['unknown']);
    expect(groupFilmEntries([archive], rows, '', 'documentary').count).toBe(1);
  });
});
