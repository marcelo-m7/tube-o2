import { describe, expect, it } from 'vitest';
import pt from './locales/pt.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';

describe('interaction feedback translations', () => {
  it('provides every feedback message in all four runtime locales', () => {
    const keys = Object.keys(en.interactionFeedback).sort();
    expect(keys).toHaveLength(19);
    for (const locale of [pt, en, es, fr]) {
      expect(Object.keys(locale.interactionFeedback).sort()).toEqual(keys);
      expect(Object.values(locale.interactionFeedback).every(value => value.trim().length > 0)).toBe(true);
    }
  });
});
