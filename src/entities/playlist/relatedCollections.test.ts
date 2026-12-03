import { describe, expect, it } from 'vitest';
import type { Playlist } from './playlist.types';
import { rankRelatedCollections } from './relatedCollections';

const collection = (id: string, tags: string[], fields: Partial<Playlist> = {}) => ({
  id, tags, is_public: true, is_ordered: false, course_code: null, unit_code: null, video_count: 3, ...fields,
} as Playlist);

describe('related cultural collections', () => {
  it('prefers specific tags and excludes the current collection and duplicates', () => {
    const source = collection('source', ['Corrida das Blogueiras', 'Brasil', 'humor']);
    const specific = collection('specific', [' corrida das blogueiras ']);
    const broad = collection('broad', ['Brasil', 'humor']);
    expect(rankRelatedCollections(source, [broad, specific, source, specific]).map(p => p.id)).toEqual(['specific', 'broad']);
  });
  it('excludes private, curricular, ordered, empty and unrelated collections', () => {
    const source = collection('source', ['MTV', 'curadoria']);
    expect(rankRelatedCollections(source, [
      collection('private', ['MTV'], {is_public: false}),
      collection('course', ['MTV'], {course_code: 'LESTI'}),
      collection('unit', ['MTV'], {unit_code: '101'}),
      collection('ordered', ['MTV'], {is_ordered: true}),
      collection('empty', ['MTV'], {video_count: 0}),
      collection('generic', ['curadoria']),
    ])).toEqual([]);
    expect(rankRelatedCollections(collection('private-source', ['MTV'], {is_public:false}), [collection('other',['MTV'])])).toEqual([]);
  });
  it('prioritizes explicit public editorial links without requiring common tags', () => {
    const source = collection('source', ['DiaTV','Corrida'], {metadata:{related_collection_slug:'extras',related_collection_slugs:['private','missing','source']}});
    const extras = collection('extras', [], {slug:'extras'});
    const thematic = collection('thematic',['Corrida']);
    const hidden = collection('hidden', [], {slug:'private', is_public:false});
    expect(rankRelatedCollections(source,[thematic, extras, hidden, source]).map(p=>p.id)).toEqual(['extras','thematic']);
  });
  it('treats the universe as a broad match rather than a programme theme', () => {
    const source = collection('source',['tv-tube','DiaTV','Corrida']);
    expect(rankRelatedCollections(source,[
      collection('a',['DiaTV','tv-tube']),
      collection('b',['Corrida']),
      collection('c',['tv-tube']),
    ]).map(p=>p.id)).toEqual(['b','a']);
  });
  it('returns stable ties and respects the requested limit', () => {
    expect(rankRelatedCollections(collection('source',['MTV']), [collection('b',['MTV']), collection('a',['MTV'])], 1).map(p => p.id)).toEqual(['a']);
  });
});
