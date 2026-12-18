import i18n from '../i18n'
import { parseDocument, type DstoryDocument, type ParseResult } from './document'
import { isEgonFileName, looksLikeEgon, readEgon } from './egon/egonImport'
import {
  isLibrary,
  libraryFileName,
  parseLibrary,
  serializeLibrary,
  type Library,
  type LibraryParseResult,
} from './library'

export const STORY_FILE_EXTENSION = '.dstory.json'
/** Taille maximale d'un fichier importé (une story fait typiquement quelques Ko). */
export const MAX_STORY_FILE_SIZE = 5 * 1024 * 1024

/** « Commande client » → `commande-client` (sans accents ni caractères spéciaux ; `story` si vide). */
export function slugify(title: string) {
  const slug = title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'story'
}

/** « Commande client » → `commande-client.dstory.json`. */
export const fileNameFor = (title: string) => `${slugify(title)}${STORY_FILE_EXTENSION}`

export const serializeStory = (doc: DstoryDocument) => JSON.stringify(doc, null, 2)

/** Lit et valide un fichier de story DStory ou egon (erreurs lisibles, réparations comprises). */
export async function readStoryFile(file: File): Promise<ParseResult> {
  if (file.size > MAX_STORY_FILE_SIZE) {
    return {
      ok: false,
      error: i18n.t('errors.tooLarge'),
    }
  }
  const text = await file.text()
  // Fichiers egon.io : .egn, .egn.svg (ou SVG contenant une story egon).
  if (isEgonFileName(file.name) || /\.svg$/i.test(file.name)) return readEgon(file.name, text)
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, error: i18n.t('errors.invalidJson') }
  }
  if (!(json as { format?: unknown })?.format && looksLikeEgon(json))
    return readEgon(file.name, text)
  return parseDocument(json)
}

/** Taille maximale d'une sauvegarde de bibliothèque. */
export const MAX_LIBRARY_FILE_SIZE = 100 * 1024 * 1024

/**
 * Lit le fichier comme sauvegarde de bibliothèque ; `null` si ce n'en est pas une (story, egon…),
 * à traiter alors comme une story.
 */
export async function readLibraryFile(file: File): Promise<LibraryParseResult | null> {
  if (!/\.json$/i.test(file.name) || file.size > MAX_LIBRARY_FILE_SIZE) return null
  let json: unknown
  try {
    json = JSON.parse(await file.text())
  } catch {
    return null
  }
  return isLibrary(json) ? parseLibrary(json) : null
}

/** Déclenche le téléchargement d'un fichier texte. */
export function downloadText(text: string, fileName: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

/** Déclenche le téléchargement d'une story au format `.dstory.json`. */
export const downloadStory = (doc: DstoryDocument) =>
  downloadText(serializeStory(doc), fileNameFor(doc.title))

/** Déclenche le téléchargement de la sauvegarde de toute la bibliothèque. */
export const downloadLibrary = (library: Library) =>
  downloadText(serializeLibrary(library), libraryFileName(new Date(library.exportedAt)))
