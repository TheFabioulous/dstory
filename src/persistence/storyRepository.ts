import { z } from 'zod'
import i18n from '../i18n'
import type { Translation } from '../i18n/locales/types'
import { parseDocument, type DstoryDocument } from './document'

const INDEX_KEY = 'dstory:index'
const CURRENT_KEY = 'dstory:current'
const FOLDERS_KEY = 'dstory:folders'
const storyKey = (id: string) => `dstory:story:${id}`

const indexSchema = z.array(
  z.object({
    id: z.string().min(1),
    title: z.string(),
    updatedAt: z.string(),
    /** Dossier de rangement (propre au navigateur, absent du document exporté). */
    folderId: z.string().min(1).optional(),
  }),
)
export type StorySummary = z.infer<typeof indexSchema>[number]

const foldersSchema = z.array(z.object({ id: z.string().min(1), name: z.string() }))
/** Dossier de rangement des stories (un seul niveau). */
export type Folder = z.infer<typeof foldersSchema>[number]

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }
/** Story chargée, avec les réparations éventuellement appliquées (voir `parseDocument`). */
export type LoadResult =
  { ok: true; value: DstoryDocument; repairs: string[] } | { ok: false; error: string }

/** Action en cours, pour le message d'erreur (« impossible de lire la story »…). */
type StorageAction = keyof Translation['errors']['actions']

const failure = (error: unknown, key: StorageAction): { ok: false; error: string } => {
  const action = i18n.t(`errors.actions.${key}`)
  const quota = error instanceof DOMException && error.name === 'QuotaExceededError'
  return {
    ok: false,
    error: quota
      ? i18n.t('errors.storageFull', { action })
      : i18n.t('errors.storageUnavailable', { action }),
  }
}

/** Accès aux stories dans le localStorage. Ne lève jamais d'exception : renvoie des `Result`. */
export function createStoryRepository(storage: Storage = window.localStorage) {
  const readIndex = (): StorySummary[] => {
    try {
      const parsed = indexSchema.safeParse(JSON.parse(storage.getItem(INDEX_KEY) ?? '[]'))
      return parsed.success ? parsed.data : []
    } catch {
      return []
    }
  }

  const writeIndex = (index: StorySummary[]) => storage.setItem(INDEX_KEY, JSON.stringify(index))

  const readFolders = (): Folder[] => {
    try {
      const parsed = foldersSchema.safeParse(JSON.parse(storage.getItem(FOLDERS_KEY) ?? '[]'))
      return parsed.success ? parsed.data : []
    } catch {
      return []
    }
  }

  const writeFolders = (folders: Folder[]) => storage.setItem(FOLDERS_KEY, JSON.stringify(folders))

  /** Range (ou sort, avec `null`) des stories ; les dossiers inconnus sont ignorés. */
  const setFolder = (ids: Set<string>, folderId: string | null) =>
    writeIndex(
      readIndex().map((entry) => {
        if (!ids.has(entry.id)) return entry
        const { folderId: _previous, ...rest } = entry
        return folderId ? { ...rest, folderId } : rest
      }),
    )

  return {
    listStories(): StorySummary[] {
      return [...readIndex()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    },

    loadStory(id: string): LoadResult {
      let raw: string | null
      try {
        raw = storage.getItem(storyKey(id))
      } catch (error) {
        return failure(error, 'readStory')
      }
      if (raw === null) return { ok: false, error: i18n.t('errors.storyNotFound') }
      let json: unknown
      try {
        json = JSON.parse(raw)
      } catch {
        return { ok: false, error: i18n.t('errors.storyUnreadable') }
      }
      const parsed = parseDocument(json)
      return parsed.ok
        ? { ok: true, value: parsed.document, repairs: parsed.repairs }
        : { ok: false, error: parsed.error }
    },

    /**
     * Enregistre une story. Une story existante garde son dossier ; `folderId` range une
     * nouvelle story (création ou import depuis un dossier ouvert).
     */
    saveStory(doc: DstoryDocument, folderId?: string | null): Result<void> {
      try {
        storage.setItem(storyKey(doc.id), JSON.stringify(doc))
        const index = readIndex()
        const previous = index.find((entry) => entry.id === doc.id)
        const folder =
          previous?.folderId ??
          (folderId && readFolders().some((f) => f.id === folderId) ? folderId : undefined)
        const summary = { id: doc.id, title: doc.title, updatedAt: doc.updatedAt }
        writeIndex([
          ...index.filter((entry) => entry.id !== doc.id),
          folder ? { ...summary, folderId: folder } : summary,
        ])
        return { ok: true, value: undefined }
      } catch (error) {
        return failure(error, 'saveStory')
      }
    },

    /** Copie une story sous un nouvel id ; renvoie la copie. */
    duplicateStory(id: string, now = new Date()): Result<DstoryDocument> {
      const source = this.loadStory(id)
      if (!source.ok) return source
      const iso = now.toISOString()
      const copy: DstoryDocument = {
        ...source.value,
        id: crypto.randomUUID(),
        title: i18n.t('defaults.copyOf', { title: source.value.title }),
        createdAt: iso,
        updatedAt: iso,
      }
      // La copie rejoint le dossier de l'original.
      const folderId = readIndex().find((entry) => entry.id === id)?.folderId
      const saved = this.saveStory(copy, folderId)
      return saved.ok ? { ok: true, value: copy } : saved
    },

    deleteStory(id: string): Result<void> {
      try {
        storage.removeItem(storyKey(id))
        writeIndex(readIndex().filter((entry) => entry.id !== id))
        if (storage.getItem(CURRENT_KEY) === id) storage.removeItem(CURRENT_KEY)
        return { ok: true, value: undefined }
      } catch (error) {
        return failure(error, 'deleteStory')
      }
    },

    listFolders(): Folder[] {
      return [...readFolders()].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
    },

    createFolder(name: string): Result<Folder> {
      try {
        const folder = {
          id: crypto.randomUUID(),
          name: name.trim() || i18n.t('defaults.newFolder'),
        }
        writeFolders([...readFolders(), folder])
        return { ok: true, value: folder }
      } catch (error) {
        return failure(error, 'createFolder')
      }
    },

    renameFolder(id: string, name: string): Result<void> {
      try {
        const trimmed = name.trim()
        if (!trimmed) return { ok: true, value: undefined }
        writeFolders(readFolders().map((f) => (f.id === id ? { ...f, name: trimmed } : f)))
        return { ok: true, value: undefined }
      } catch (error) {
        return failure(error, 'renameFolder')
      }
    },

    /** Supprime un dossier ; ses stories sont supprimées avec lui, ou sorties du dossier. */
    deleteFolder(id: string, withStories: boolean): Result<string[]> {
      try {
        const inside = readIndex()
          .filter((entry) => entry.folderId === id)
          .map((entry) => entry.id)
        if (withStories) {
          for (const storyId of inside) {
            const deleted = this.deleteStory(storyId)
            if (!deleted.ok) return deleted
          }
        } else {
          setFolder(new Set(inside), null)
        }
        writeFolders(readFolders().filter((f) => f.id !== id))
        return { ok: true, value: withStories ? inside : [] }
      } catch (error) {
        return failure(error, 'deleteFolder')
      }
    },

    /** Range une story dans un dossier, ou la sort de son dossier (`null`). */
    moveStory(storyId: string, folderId: string | null): Result<void> {
      try {
        if (folderId && !readFolders().some((f) => f.id === folderId)) {
          return { ok: false, error: i18n.t('errors.folderNotFound') }
        }
        setFolder(new Set([storyId]), folderId)
        return { ok: true, value: undefined }
      } catch (error) {
        return failure(error, 'moveStory')
      }
    },

    getCurrentId(): string | null {
      try {
        return storage.getItem(CURRENT_KEY)
      } catch {
        return null
      }
    },

    setCurrentId(id: string) {
      try {
        storage.setItem(CURRENT_KEY, id)
      } catch {
        // Préférence de confort : ignorée si le stockage est indisponible.
      }
    },
  }
}

export type StoryRepository = ReturnType<typeof createStoryRepository>
