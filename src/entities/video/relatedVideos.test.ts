import { describe, expect, it } from 'vitest';
import type { VideoWithCategory } from './video.types';
import { normalizeRelatedTags, rankRelatedVideos, relatedSearchTags } from './relatedVideos';

const video = (id: string, category_id: string, tags: string[], created_at = '2026-01-01'): VideoWithCategory => ({
  id, category_id, created_at, enrichment: { semantic_tags: tags },
} as VideoWithCategory);

describe('related video ranking', () => {
  it('normalizes duplicate and reordered tags', () => {
    expect(normalizeRelatedTags([' React ', 'web', 'React', ''])).toEqual(['React', 'web']);
  });
  it('ranks shared topics above category-only results, deduplicates and excludes the current video', () => {
    const topic = video('topic', 'other', ['React', 'web']);
    const category = video('category', 'cat', []);
    const unrelated = video('unrelated', 'other', []);
    expect(rankRelatedVideos([category, topic, topic, unrelated, video('current', 'cat', ['React'])], 'current', 'cat', ['react', 'web'], 4).map((v) => v.id)).toEqual(['topic', 'category']);
  });
  it('works for uncategorized videos and resolves ties deterministically', () => {
    expect(rankRelatedVideos([video('b', 'other', ['web']), video('a', 'other', ['web'])], 'current', null, ['web'], 1).map((v) => v.id)).toEqual(['a']);
  });
  it('falls back to category when no tags are available', () => {
    expect(rankRelatedVideos([video('older', 'cat', []), video('newer', 'cat', [], '2026-02-01')], 'current', 'cat', [], 4).map((v) => v.id)).toEqual(['newer', 'older']);
  });
  it('prefers precise series and creator tags over broad cultural labels', () => {
    const broad = video('broad', 'cat', ['Brasil', 'humor', 'cultura pop', 'televisão'], '2026-02-01');
    const specific = video('specific', 'other', ['Corrida das Blogueiras']);
    const sourceTags = ['Brasil', 'humor', 'cultura pop', 'televisão', 'Corrida das Blogueiras'];
    expect(relatedSearchTags(sourceTags)).toEqual(['Corrida das Blogueiras']);
    expect(rankRelatedVideos([broad, specific], 'current', 'cat', sourceTags, 4).map((v) => v.id)).toEqual(['specific', 'broad']);
  });
  it('ignores operational and legacy tags as evidence of affinity', () => {
    expect(normalizeRelatedTags(['Monynha', 'curadoria', 'youtube', 'und', 'fun', 'IA'])).toEqual(['IA']);
    expect(rankRelatedVideos([video('generic', 'other', ['monynha', 'curadoria'])], 'current', null, ['Monynha', 'curadoria'], 4)).toEqual([]);
  });
  it('retains broad topics when no specific search terms exist', () => {
    expect(relatedSearchTags(['humor', 'Brasil', 'curadoria'])).toEqual(['Brasil', 'humor']);
    expect(rankRelatedVideos([video('broad', 'other', ['humor'])], 'current', null, ['humor'], 4).map((v) => v.id)).toEqual(['broad']);
  });
});
