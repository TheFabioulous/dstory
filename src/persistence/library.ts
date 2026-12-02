import { z } from 'zod'
import i18n from '../i18n'
import { parseDocument, type DstoryDocument } from './document'
import type { Folder } from './storyRepository'

/**
 * Sauvegarde de toute la bibliothèque (stories et dossiers) dans un seul fichier, pour la
 * protéger d'un effacement des données du navigateur ou la transférer vers un autre navigateur.
 */
export const LIBRARY_FORMAT = 'dstory-library'
export const LIBRARY_VERSION = 1
export const LIBRARY_FILE_EXTENSION = '.dstory-library.json'

export type LibraryStory = { document: DstoryDocument; folderId?: string }

export type Library = {
  format: typeof LIBRARY_FORMAT
  version: typeof LIBRARY_VERSION
  exportedAt: string
  folders: Folder[]
  stories: LibraryStory[]
}

/** Résultat de la lecture : les stories illisibles sont écartées (et comptées), pas bloquantes. */
export type LibraryParseResult =
  { ok: true; library: Library; skipped: number; repairs: string[] } | { ok: false; error: string }

const librarySchema = z.object({
  format: z.literal(LIBRARY_FORMAT),
  version: z.literal(LIBRARY_VERSION),
  exportedAt: z.string(),
  folders: z.array(z.object({ id: z.string().min(1), name: z.string() })),
  stories: z.array(z.object({ document: z.unknown(), folderId: z.string().min(1).optional() })),
})

/** Vrai si le JSON est une sauvegarde de bibliothèque (et non une story). */
export const isLibrary = (json: unknown) =>
  typeof json === 'object' &&
  json !== null &&
  (json as { format?: unknown }).format === LIBRARY_FORMAT

export function buildLibrary(
  stories: LibraryStory[],
  folders: Folder[],
  now = new Date(),
): Library {
  return {
    format: LIBRARY_FORMAT,
    version: LIBRARY_VERSION,
    exportedAt: now.toISOString(),
    folders,
    stories,
  }
}

/** Valide une sauvegarde ; chaque story passe par la même validation qu'un fichier de story. */
export function parseLibrary(raw: unknown): LibraryParseResult {
  const parsed = librarySchema.safeParse(raw)
  if (!parsed.success) {
    const version = (raw as { version?: unknown })?.version
    return isLibrary(raw) && version !== LIBRARY_VERSION
      ? { ok: false, error: i18n.t('library.unsupportedVersion', { version: String(version) }) }
      : { ok: false, error: i18n.t('library.invalid') }
  }
  const folderIds = new Set(parsed.data.folders.map((folder) => folder.id))
  const stories: LibraryStory[] = []
  const repairs: string[] = []
  let skipped = 0
  for (const entry of parsed.data.stories) {
    const story = parseDocument(entry.document)
    if (!story.ok) {
      skipped++
      continue
    }
    repairs.push(...story.repairs)
    const folderId = entry.folderId && folderIds.has(entry.folderId) ? entry.folderId : undefined
    stories.push(folderId ? { document: story.document, folderId } : { document: story.document })
  }
  return {
    ok: true,
    library: { ...parsed.data, stories },
    skipped,
    repairs,
  }
}

/** `dstory-library-2026-12-02.dstory-library.json` */
export const libraryFileName = (now = new Date()) =>
  `dstory-library-${now.toISOString().slice(0, 10)}${LIBRARY_FILE_EXTENSION}`

export const serializeLibrary = (library: Library) => JSON.stringify(library, null, 2)

/** Jours sans sauvegarde au-delà desquels on la rappelle. */
export const BACKUP_REMINDER_DAYS = 7
const DAY = 24 * 3600 * 1000

/**
 * Faut-il rappeler de sauvegarder ? Oui si des stories ont changé depuis la dernière sauvegarde
 * (ou depuis la première utilisation, s'il n'y en a jamais eu) et que celle-ci date de plus de
 * 7 jours — sauf rappel reporté.
 */
export function needsBackupReminder({
  storiesUpdatedAt,
  lastBackup,
  firstUse,
  snoozedUntil,
  now = new Date(),
}: {
  storiesUpdatedAt: string[]
  lastBackup: string | null
  firstUse: string | null
  snoozedUntil: string | null
  now?: Date
}) {
  if (snoozedUntil && now.getTime() < new Date(snoozedUntil).getTime()) return false
  const reference = lastBackup ?? firstUse
  if (!reference) return false
  const since = new Date(reference).getTime()
  if (Number.isNaN(since) || now.getTime() - since < BACKUP_REMINDER_DAYS * DAY) return false
  return storiesUpdatedAt.some((updatedAt) => new Date(updatedAt).getTime() > since)
}
