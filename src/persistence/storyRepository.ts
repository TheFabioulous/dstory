import { z } from 'zod'
import { parseDocument, type DstoryDocument } from './document'

const INDEX_KEY = 'dstory:index'
const CURRENT_KEY = 'dstory:current'
const storyKey = (id: string) => `dstory:story:${id}`

const indexSchema = z.array(
  z.object({ id: z.string().min(1), title: z.string(), updatedAt: z.string() }),
)
export type StorySummary = z.infer<typeof indexSchema>[number]

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }
/** Story chargée, avec les réparations éventuellement appliquées (voir `parseDocument`). */
export type LoadResult =
  { ok: true; value: DstoryDocument; repairs: string[] } | { ok: false; error: string }

const failure = (error: unknown, action: string): { ok: false; error: string } => {
  const quota = error instanceof DOMException && error.name === 'QuotaExceededError'
  return {
    ok: false,
    error: quota
      ? `Espace de stockage du navigateur plein : impossible ${action}.`
      : `Stockage du navigateur indisponible : impossible ${action}.`,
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

  return {
    listStories(): StorySummary[] {
      return [...readIndex()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    },

    loadStory(id: string): LoadResult {
      let raw: string | null
      try {
        raw = storage.getItem(storyKey(id))
      } catch (error) {
        return failure(error, 'de lire la story')
      }
      if (raw === null) return { ok: false, error: 'Story introuvable.' }
      let json: unknown
      try {
        json = JSON.parse(raw)
      } catch {
        return { ok: false, error: 'Story illisible : JSON invalide.' }
      }
      const parsed = parseDocument(json)
      return parsed.ok
        ? { ok: true, value: parsed.document, repairs: parsed.repairs }
        : { ok: false, error: parsed.error }
    },

    saveStory(doc: DstoryDocument): Result<void> {
      try {
        storage.setItem(storyKey(doc.id), JSON.stringify(doc))
        const summary = { id: doc.id, title: doc.title, updatedAt: doc.updatedAt }
        const index = readIndex().filter((entry) => entry.id !== doc.id)
        writeIndex([...index, summary])
        return { ok: true, value: undefined }
      } catch (error) {
        return failure(error, 'd’enregistrer la story')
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
        title: `Copie de ${source.value.title}`,
        createdAt: iso,
        updatedAt: iso,
      }
      const saved = this.saveStory(copy)
      return saved.ok ? { ok: true, value: copy } : saved
    },

    deleteStory(id: string): Result<void> {
      try {
        storage.removeItem(storyKey(id))
        writeIndex(readIndex().filter((entry) => entry.id !== id))
        if (storage.getItem(CURRENT_KEY) === id) storage.removeItem(CURRENT_KEY)
        return { ok: true, value: undefined }
      } catch (error) {
        return failure(error, 'de supprimer la story')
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
