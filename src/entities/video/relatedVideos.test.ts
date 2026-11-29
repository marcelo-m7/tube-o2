import { describe, expect, it } from 'vitest';
import type { VideoWithCategory } from './video.types';
import { normalizeRelatedTags, rankRelatedVideos } from './relatedVideos';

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
});
