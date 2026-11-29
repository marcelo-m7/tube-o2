import i18n, { type BackendModule } from 'i18next';
import { initReactI18next } from 'react-i18next';
import translation_en from './locales/en.json';

const localeLoaders = {
  pt: () => import('./locales/pt.json'),
  es: () => import('./locales/es.json'),
  fr: () => import('./locales/fr.json'),
};

const supportedLanguages = ['en', 'pt', 'es', 'fr'];

function getInitialLanguage(): string {
  try {
    const stored = localStorage.getItem('i18nextLng');
    return stored && supportedLanguages.includes(stored) ? stored : 'pt';
  } catch {
    return 'pt';
  }
}

const localeBackend: BackendModule = {
  type: 'backend',
  init() {},
  read(language, namespace, callback) {
    if (namespace !== 'translation' || !Object.prototype.hasOwnProperty.call(localeLoaders, language)) {
      callback(new Error('Unsupported locale resource'), false);
      return;
    }
    const load = localeLoaders[language as keyof typeof localeLoaders];
    void load().then((module) => callback(null, module.default), (error: unknown) => callback(
      error instanceof Error ? error : new Error('Could not load locale resource'),
      false,
    ));
  },
};

export const resources = { en: { translation: translation_en } };

export const i18nReady = i18n
  .use(localeBackend)
  .use(initReactI18next)
  .init({
    resources,
    partialBundledLanguages: true,
    supportedLngs: supportedLanguages,
    lng: getInitialLanguage(),
    fallbackLng: 'en',
    load: 'languageOnly',
    initAsync: false,
    interpolation: { escapeValue: false },
  });

export default i18n;
