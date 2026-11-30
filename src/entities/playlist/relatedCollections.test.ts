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
  it('returns stable ties and respects the requested limit', () => {
    expect(rankRelatedCollections(collection('source',['MTV']), [collection('b',['MTV']), collection('a',['MTV'])], 1).map(p => p.id)).toEqual(['a']);
  });
});
