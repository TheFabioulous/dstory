import { parseDocument, type DstoryDocument, type ParseResult } from './document'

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

/** Lit et valide un fichier de story (erreurs lisibles, réparations comprises). */
export async function readStoryFile(file: File): Promise<ParseResult> {
  if (file.size > MAX_STORY_FILE_SIZE) {
    return {
      ok: false,
      error: 'Fichier trop volumineux pour être une story dstory (5 Mo maximum).',
    }
  }
  let json: unknown
  try {
    json = JSON.parse(await file.text())
  } catch {
    return { ok: false, error: 'Fichier illisible : JSON invalide.' }
  }
  return parseDocument(json)
}

/** Déclenche le téléchargement d'une story au format `.dstory.json`. */
export function downloadStory(doc: DstoryDocument) {
  const url = URL.createObjectURL(new Blob([serializeStory(doc)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileNameFor(doc.title)
  link.click()
  URL.revokeObjectURL(url)
}
