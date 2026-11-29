import { create } from 'zustand'
import {
  emptyDocument,
  fromDocument,
  toDocument,
  type DocumentMeta,
  type DstoryDocument,
} from '../persistence/document'
import { downloadStory, readStoryFile } from '../persistence/storyFile'
import {
  createStoryRepository,
  type Result,
  type StoryRepository,
  type StorySummary,
} from '../persistence/storyRepository'
import { useDiagramStore } from './diagramStore'

export type SaveStatus = 'saved' | 'pending' | 'error'

/** Résultat d'un import de fichier. En cas de conflit, rien n'a encore été écrit. */
export type ImportResult =
  | { status: 'imported' }
  | { status: 'error'; error: string }
  | { status: 'conflict'; document: DstoryDocument; repairs: string[]; existingTitle: string }
export type StoryEntry = StorySummary & { error: string | null }

type StoryState = {
  /** Story ouverte dans l'éditeur. */
  meta: DocumentMeta | null
  status: SaveStatus
  error: string | null
  /** Incrémenté à chaque ouverture : le canvas recadre la vue. */
  loadToken: number
  stories: StoryEntry[]
  /** Contenu (hors `updatedAt`) du dernier enregistrement, pour détecter les changements. */
  lastSavedKey: string
  /** Vrai pendant le remplacement du diagramme : l'autosave doit l'ignorer. */
  applying: boolean
  /** Message à afficher après une réparation automatique au chargement. */
  notice: { title: string; message: string } | null
  clearNotice: () => void

  init: () => void
  refresh: () => void
  open: (id: string) => boolean
  create: () => void
  rename: (id: string, title: string) => void
  duplicate: (id: string) => void
  remove: (id: string) => void
  /** Télécharge la story en `.dstory.json` (la story courante est d'abord enregistrée). */
  exportStory: (id: string) => Result<void>
  importFile: (file: File) => Promise<ImportResult>
  /** Conflit résolu en écrasant la story locale de même id. */
  importReplace: (document: DstoryDocument, repairs: string[], noticeTitle?: string) => void
  /** Conflit résolu en gardant les deux : le fichier devient une nouvelle story. */
  importAsCopy: (document: DstoryDocument, repairs: string[]) => void
  isDirty: () => boolean
  markPending: () => void
  saveNow: () => void
}

let repository: StoryRepository = createStoryRepository()
let download: (doc: DstoryDocument) => void = downloadStory

/** Pour les tests : remplace le téléchargement (pas d'accès au DOM). */
export const setStoryDownloader = (next: (doc: DstoryDocument) => void) => {
  download = next
}

/** Pour les tests : remplace le dépôt (stockage simulé). */
export const setStoryRepository = (next: StoryRepository) => {
  repository = next
}

/** Clé de comparaison d'un document, indépendante de sa date de modification. */
const contentKey = (doc: DstoryDocument) => JSON.stringify({ ...doc, updatedAt: '' })

const currentDocument = (meta: DocumentMeta, updatedAt = meta.updatedAt) => {
  const { nodes, edges, iconSet } = useDiagramStore.getState()
  return toDocument({ ...meta, updatedAt }, nodes, edges, iconSet)
}

export const useStoryStore = create<StoryState>()((set, get) => {
  const apply = (doc: DstoryDocument, repairs: string[] = [], noticeTitle = 'Story corrigée') => {
    set({ applying: true })
    useDiagramStore.getState().load(fromDocument(doc))
    const { id, title, createdAt, updatedAt } = doc
    set((state) => ({
      applying: false,
      meta: { id, title, createdAt, updatedAt },
      status: 'saved',
      error: null,
      loadToken: state.loadToken + 1,
      lastSavedKey: contentKey(doc),
    }))
    repository.setCurrentId(id)
    if (repairs.length > 0) {
      // La version réparée remplace aussitôt l'ancienne dans le stockage.
      repository.saveStory(doc)
      set({ notice: { title: noticeTitle, message: `« ${title} » : ${repairs.join(' ')}` } })
    }
    get().refresh()
  }

  /** Ouvre la story lisible la plus récente (sauf `exceptId`), sinon une nouvelle. */
  const openMostRecent = (exceptId?: string) => {
    for (const entry of repository.listStories()) {
      if (entry.id === exceptId) continue
      const loaded = repository.loadStory(entry.id)
      if (loaded.ok) return apply(loaded.value, loaded.repairs)
    }
    get().create()
  }

  return {
    meta: null,
    status: 'saved',
    error: null,
    loadToken: 0,
    stories: [],
    lastSavedKey: '',
    applying: false,
    notice: null,
    clearNotice: () => set({ notice: null }),

    init: () => {
      const currentId = repository.getCurrentId()
      const current = currentId ? repository.loadStory(currentId) : null
      if (current?.ok) apply(current.value, current.repairs)
      else openMostRecent()
    },

    refresh: () =>
      set({
        stories: repository.listStories().map((summary) => {
          const loaded = repository.loadStory(summary.id)
          return { ...summary, error: loaded.ok ? null : loaded.error }
        }),
      }),

    open: (id) => {
      if (id === get().meta?.id) return true
      const loaded = repository.loadStory(id)
      if (!loaded.ok) return false
      get().saveNow()
      apply(loaded.value, loaded.repairs)
      return true
    },

    create: () => {
      if (get().meta) get().saveNow()
      const doc = emptyDocument()
      const saved = repository.saveStory(doc)
      apply(doc)
      if (!saved.ok) set({ status: 'error', error: saved.error })
    },

    rename: (id, title) => {
      const name = title.trim() || 'Sans titre'
      const { meta } = get()
      if (meta?.id === id) {
        if (meta.title !== name) set({ meta: { ...meta, title: name } })
        return
      }
      const loaded = repository.loadStory(id)
      if (!loaded.ok) return
      repository.saveStory({ ...loaded.value, title: name, updatedAt: new Date().toISOString() })
      get().refresh()
    },

    duplicate: (id) => {
      if (id === get().meta?.id) get().saveNow()
      repository.duplicateStory(id)
      get().refresh()
    },

    remove: (id) => {
      repository.deleteStory(id)
      if (id === get().meta?.id) openMostRecent(id)
      else get().refresh()
    },

    exportStory: (id) => {
      if (id === get().meta?.id) get().saveNow()
      const loaded = repository.loadStory(id)
      if (!loaded.ok) return loaded
      download(loaded.value)
      return { ok: true, value: undefined }
    },

    importFile: async (file) => {
      const parsed = await readStoryFile(file)
      if (!parsed.ok) return { status: 'error', error: parsed.error }
      const existing = repository.listStories().find((story) => story.id === parsed.document.id)
      if (existing) {
        return {
          status: 'conflict',
          document: parsed.document,
          repairs: parsed.repairs,
          existingTitle: existing.title,
        }
      }
      get().importReplace(
        parsed.document,
        parsed.repairs,
        parsed.origin === 'egon' ? 'Import egon : à savoir' : undefined,
      )
      return { status: 'imported' }
    },

    importReplace: (document, repairs, noticeTitle) => {
      // La story courante est enregistrée avant d'être quittée… sauf si c'est elle qu'on remplace.
      if (get().meta && get().meta?.id !== document.id) get().saveNow()
      repository.saveStory(document)
      apply(document, repairs, noticeTitle)
    },

    importAsCopy: (document, repairs) => {
      const now = new Date().toISOString()
      get().importReplace(
        {
          ...document,
          id: crypto.randomUUID(),
          title: `${document.title} (importée)`,
          createdAt: now,
          updatedAt: now,
        },
        repairs,
      )
    },

    isDirty: () => {
      const { meta, lastSavedKey } = get()
      return meta !== null && contentKey(currentDocument(meta)) !== lastSavedKey
    },

    markPending: () => {
      if (get().status !== 'pending') set({ status: 'pending' })
    },

    saveNow: () => {
      const { meta } = get()
      if (!meta) return
      if (!get().isDirty() && get().status !== 'error') {
        set({ status: 'saved' })
        return
      }
      const doc = currentDocument(meta, new Date().toISOString())
      const saved = repository.saveStory(doc)
      if (!saved.ok) {
        set({ status: 'error', error: saved.error })
        return
      }
      // Mise à jour ciblée de la liste (évite de revalider toutes les stories à chaque autosave).
      const entry: StoryEntry = {
        id: doc.id,
        title: doc.title,
        updatedAt: doc.updatedAt,
        error: null,
      }
      set((state) => ({
        meta: { ...meta, updatedAt: doc.updatedAt },
        status: 'saved',
        error: null,
        lastSavedKey: contentKey(doc),
        stories: [entry, ...state.stories.filter((story) => story.id !== doc.id)],
      }))
    },
  }
})
