import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import { z } from 'zod'
import { en as zodEn, fr as zodFr } from 'zod/locales'
import { en } from './locales/en'
import { fr } from './locales/fr'

export const LANGUAGES = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
] as const
export type Language = (typeof LANGUAGES)[number]['code']

/** Clé du localStorage où le choix de langue est retenu. */
export const LANGUAGE_STORAGE_KEY = 'dstory:language'

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { fr: { translation: fr }, en: { translation: en } },
    supportedLngs: LANGUAGES.map((language) => language.code),
    // Langue du navigateur si elle est disponible, sinon l'anglais.
    fallbackLng: 'en',
    load: 'languageOnly',
    nonExplicitSupportedLngs: true,
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ['localStorage'],
    },
    interpolation: { escapeValue: false },
    initAsync: false,
  })

/** Langue effective (une des langues proposées). */
export const currentLanguage = (): Language => (i18n.resolvedLanguage === 'fr' ? 'fr' : 'en')

// Messages de validation (Zod) et attribut `lang` de la page suivent la langue.
const syncLanguage = () => {
  z.config(currentLanguage() === 'fr' ? zodFr() : zodEn())
  if (typeof document !== 'undefined') document.documentElement.lang = currentLanguage()
}
syncLanguage()
i18n.on('languageChanged', syncLanguage)

export default i18n
