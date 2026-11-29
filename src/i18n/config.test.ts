import { afterEach, describe, expect, it } from 'vitest';
import i18n, { i18nReady } from './config';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('on-demand locale loading', () => {
  it('starts with the bundled English fallback and loads other languages on demand', async () => {
    await i18nReady;
    expect(i18n.hasResourceBundle('en', 'translation')).toBe(true);
    expect(i18n.hasResourceBundle('fr', 'translation')).toBe(false);
    await i18n.changeLanguage('fr');
    expect(i18n.hasResourceBundle('fr', 'translation')).toBe(true);
    expect(i18n.language).toBe('fr');
    expect(i18n.t('header.languageLabel')).not.toBe('header.languageLabel');
    await i18n.changeLanguage('es');
    expect(i18n.hasResourceBundle('es', 'translation')).toBe(true);
    await i18n.changeLanguage('pt');
    expect(i18n.hasResourceBundle('pt', 'translation')).toBe(true);
  });
});
