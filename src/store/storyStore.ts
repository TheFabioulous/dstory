import { create } from 'zustand'
import {
  cleanCharacteristics,
  hasCharacteristics,
  type Characteristics,
} from '../model/characteristics'
import { withDefinition } from '../model/definitions'
import i18n from '../i18n'
import {
  emptyDocument,
  fromDocument,
  toDocument,
  type DocumentMeta,
  type DstoryDocument,
  type ParseResult,
} from '../persistence/document'
import { BACKUP_REMINDER_DAYS, type Library } from '../persistence/library'
import { decodeStory, encodeStory, shareUrl } from '../persistence/shareLink'
import {
  downloadLibrary,
  downloadStory,
  readLibraryFile,
  readStoryFile,
} from '../persistence/storyFile'
import {
  createStoryRepository,
  type BackupInfo,
  type Folder,
  type LibraryMergeSummary,
  type Result,
  type StoryRepository,
  type StorySummary,
} from '../persistence/storyRepository'
import { useDiagramStore } from './diagramStore'

export type SaveStatus = 'saved' | 'pending' | 'error'

/** Résultat d'un import de fichier. En cas de conflit, rien n'a encore été écrit. */
export type ImportResult =
  | { status: 'imported' }
  /** Sauvegarde de bibliothèque fusionnée. */
  | { status: 'library'; summary: LibraryMergeSummary; skipped: number }
  | { status: 'error'; error: string }
  | { status: 'conflict'; document: DstoryDocument; repairs: string[]; existingTitle: string }
/** Story de la liste ; ses caractéristiques servent aux pastilles. */
export type StoryEntry = StorySummary & {
  error: string | null
  characteristics?: Characteristics
}

type StoryState = {
  /** Story ouverte dans l'éditeur. */
  meta: DocumentMeta | null
  status: SaveStatus
  error: string | null
  /** Incrémenté à chaque ouverture : le canvas recadre la vue. */
  loadToken: number
  stories: StoryEntry[]
  /**
   * Story ouverte depuis un lien de partage : affichée en lecture seule, hors bibliothèque
   * (rien n'est enregistré tant que l'utilisateur ne l'ajoute pas).
   */
  shared: { document: DstoryDocument; repairs: string[] } | null
  /** Affiche la story d'un lien de partage (la story courante est d'abord enregistrée). */
  viewShared: (token: string) => Promise<ParseResult>
  /** Ajoute la story partagée à la bibliothèque (copie si elle y est déjà) et l'ouvre. */
  saveShared: () => void
  /** Quitte l'aperçu et rouvre la story de la bibliothèque. */
  closeShared: () => void
  /** Lien de partage d'une story (par défaut celle affichée, aperçu compris). */
  createShareLink: (id?: string) => Promise<Result<string>>
  /** Dates de sauvegarde, pour l'indication et le rappel. */
  backup: BackupInfo
  /** Le navigateur s'engage à ne pas effacer les données de lui-même (`null` : inconnu). */
  persisted: boolean | null
  setPersisted: (persisted: boolean | null) => void
  /** Télécharge la sauvegarde de toute la bibliothèque (la story courante est d'abord enregistrée). */
  exportLibrary: () => Result<{ skipped: number }>
  /** Reporte le rappel de sauvegarde de 7 jours. */
  snoozeBackupReminder: () => void
  /** Dossiers de rangement, triés par nom. */
  folders: Folder[]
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
  /** Nouvelle story, rangée dans `folderId` (dossier ouvert dans la liste) s'il est donné. */
  create: (folderId?: string | null) => void
  /** Caractéristiques de la story ouverte (enregistrées avec elle ; vides : retirées). */
  setCharacteristics: (characteristics: Characteristics) => void
  /** Définition d'un nom du dictionnaire (texte vide : retirée), enregistrée avec la story. */
  setDefinition: (name: string, text: string) => void
  rename: (id: string, title: string) => void
  duplicate: (id: string) => void
  remove: (id: string) => void
  /** Télécharge la story en `.dstory.json` (la story courante est d'abord enregistrée). */
  exportStory: (id: string) => Result<void>
  /** Importe un fichier ; une nouvelle story est rangée dans `folderId` s'il est donné. */
  importFile: (file: File, folderId?: string | null) => Promise<ImportResult>
  /** Conflit résolu en écrasant la story locale de même id (elle garde son dossier). */
  importReplace: (
    document: DstoryDocument,
    repairs: string[],
    noticeTitle?: string,
    folderId?: string | null,
  ) => void
  /** Conflit résolu en gardant les deux : le fichier devient une nouvelle story. */
  importAsCopy: (document: DstoryDocument, repairs: string[], folderId?: string | null) => void
  createFolder: (name: string) => string | null
  renameFolder: (id: string, name: string) => void
  /** Supprime un dossier ; ses stories sont supprimées avec lui ou sorties du dossier. */
  removeFolder: (id: string, withStories: boolean) => void
  /** Range une story dans un dossier, ou la sort de son dossier (`null`). */
  moveStory: (storyId: string, folderId: string | null) => void
  isDirty: () => boolean
  markPending: () => void
  saveNow: () => void
}

let repository: StoryRepository = createStoryRepository()
let download: (doc: DstoryDocument) => void = downloadStory
let downloadBackup: (library: Library) => void = downloadLibrary

/** Pour les tests : remplace le téléchargement de la sauvegarde. */
export const setLibraryDownloader = (next: (library: Library) => void) => {
  downloadBackup = next
}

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
  const apply = (
    doc: DstoryDocument,
    repairs: string[] = [],
    noticeTitle = i18n.t('notices.repaired'),
  ) => {
    set({ applying: true })
    useDiagramStore.getState().load(fromDocument(doc))
    const { id, title, createdAt, updatedAt, characteristics, definitions } = doc
    set((state) => ({
      applying: false,
      shared: null,
      meta: {
        id,
        title,
        createdAt,
        updatedAt,
        ...(characteristics ? { characteristics } : {}),
        ...(definitions && Object.keys(definitions).length ? { definitions } : {}),
      },
      status: 'saved',
      error: null,
      loadToken: state.loadToken + 1,
      lastSavedKey: contentKey(doc),
    }))
    repository.setCurrentId(id)
    if (repairs.length > 0) {
      // La version réparée remplace aussitôt l'ancienne dans le stockage.
      repository.saveStory(doc)
      set({
        notice: {
          title: noticeTitle,
          message: i18n.t('notices.message', { title, details: repairs.join(' ') }),
        },
      })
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
    shared: null,
    folders: [],
    backup: { lastBackup: null, firstUse: null, snoozedUntil: null },
    persisted: null,
    setPersisted: (persisted) => set({ persisted }),
    lastSavedKey: '',
    applying: false,
    notice: null,
    clearNotice: () => set({ notice: null }),

    init: () => {
      repository.markFirstUse()
      const currentId = repository.getCurrentId()
      const current = currentId ? repository.loadStory(currentId) : null
      if (current?.ok) apply(current.value, current.repairs)
      else openMostRecent()
    },

    refresh: () =>
      set({
        stories: repository.listStories().map((summary) => {
          const loaded = repository.loadStory(summary.id)
          return loaded.ok
            ? {
                ...summary,
                error: null,
                ...(loaded.value.characteristics
                  ? { characteristics: loaded.value.characteristics }
                  : {}),
              }
            : { ...summary, error: loaded.error }
        }),
        folders: repository.listFolders(),
        backup: repository.getBackupInfo(),
      }),

    viewShared: async (token) => {
      const parsed = await decodeStory(token)
      if (!parsed.ok) return parsed
      get().saveNow()
      set({ applying: true })
      useDiagramStore.getState().load(fromDocument(parsed.document))
      set((state) => ({
        applying: false,
        shared: { document: parsed.document, repairs: parsed.repairs },
        loadToken: state.loadToken + 1,
      }))
      return parsed
    },

    saveShared: () => {
      const { shared } = get()
      if (!shared) return
      const now = new Date().toISOString()
      const exists = repository.listStories().some((story) => story.id === shared.document.id)
      // Déjà dans la bibliothèque (lien de sa propre story, ou reçu deux fois) : on ajoute une copie.
      const document = exists
        ? { ...shared.document, id: crypto.randomUUID(), createdAt: now, updatedAt: now }
        : shared.document
      const saved = repository.saveStory(document)
      apply(document, shared.repairs)
      if (!saved.ok) set({ status: 'error', error: saved.error })
    },

    closeShared: () => {
      if (!get().shared) return
      const currentId = get().meta?.id
      const current = currentId ? repository.loadStory(currentId) : null
      if (current?.ok) apply(current.value, current.repairs)
      else openMostRecent()
    },

    createShareLink: async (id) => {
      const { shared, meta } = get()
      let document: DstoryDocument
      if (!id && shared) {
        document = shared.document
      } else {
        const storyId = id ?? meta?.id
        if (!storyId) return { ok: false, error: i18n.t('errors.storyNotFound') }
        if (storyId === meta?.id) get().saveNow()
        const loaded = repository.loadStory(storyId)
        if (!loaded.ok) return loaded
        document = loaded.value
      }
      try {
        return { ok: true, value: shareUrl(await encodeStory(document), window.location) }
      } catch {
        return { ok: false, error: i18n.t('share.failed') }
      }
    },

    exportLibrary: () => {
      if (get().meta) get().saveNow()
      const exported = repository.exportLibrary()
      if (!exported.ok) return exported
      downloadBackup(exported.value.library)
      repository.setLastBackup(new Date(exported.value.library.exportedAt))
      get().refresh()
      return { ok: true, value: { skipped: exported.value.skipped } }
    },

    snoozeBackupReminder: () => {
      repository.snoozeBackup(new Date(Date.now() + BACKUP_REMINDER_DAYS * 24 * 3600 * 1000))
      set({ backup: repository.getBackupInfo() })
    },

    open: (id) => {
      if (id === get().meta?.id && !get().shared) return true
      const loaded = repository.loadStory(id)
      if (!loaded.ok) return false
      get().saveNow()
      apply(loaded.value, loaded.repairs)
      return true
    },

    create: (folderId) => {
      if (get().meta) get().saveNow()
      const doc = emptyDocument()
      const saved = repository.saveStory(doc, folderId)
      apply(doc)
      if (!saved.ok) set({ status: 'error', error: saved.error })
    },

    setCharacteristics: (characteristics) => {
      const { meta, shared } = get()
      if (!meta || shared) return
      const clean = cleanCharacteristics(characteristics)
      const { characteristics: _previous, ...rest } = meta
      set({
        meta: hasCharacteristics(clean) ? { ...rest, characteristics: clean } : rest,
      })
    },

    setDefinition: (name, text) => {
      const { meta, shared } = get()
      if (!meta || shared) return
      const definitions = withDefinition(meta.definitions, name, text)
      const { definitions: _previous, ...rest } = meta
      set({ meta: Object.keys(definitions).length ? { ...rest, definitions } : rest })
    },

    rename: (id, title) => {
      const name = title.trim() || i18n.t('defaults.untitled')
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

    importFile: async (file, folderId) => {
      const library = await readLibraryFile(file)
      if (library) {
        if (!library.ok) return { status: 'error', error: library.error }
        // La story ouverte est enregistrée d'abord, pour comparer la version la plus récente.
        get().saveNow()
        const merged = repository.importLibrary(library.library)
        if (!merged.ok) return { status: 'error', error: merged.error }
        // Story ouverte mise à jour par la sauvegarde : on recharge sa nouvelle version.
        const currentId = get().meta?.id
        const reloaded = currentId ? repository.loadStory(currentId) : null
        if (reloaded?.ok && reloaded.value.updatedAt !== get().meta?.updatedAt) {
          apply(reloaded.value, reloaded.repairs)
        } else {
          get().refresh()
        }
        return { status: 'library', summary: merged.value, skipped: library.skipped }
      }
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
        parsed.origin === 'egon' ? i18n.t('notices.egonImport') : undefined,
        folderId,
      )
      return { status: 'imported' }
    },

    importReplace: (document, repairs, noticeTitle, folderId) => {
      // La story courante est enregistrée avant d'être quittée… sauf si c'est elle qu'on remplace.
      if (get().meta && get().meta?.id !== document.id) get().saveNow()
      repository.saveStory(document, folderId)
      apply(document, repairs, noticeTitle)
    },

    importAsCopy: (document, repairs, folderId) => {
      const now = new Date().toISOString()
      get().importReplace(
        {
          ...document,
          id: crypto.randomUUID(),
          title: i18n.t('defaults.imported', { title: document.title }),
          createdAt: now,
          updatedAt: now,
        },
        repairs,
        undefined,
        folderId,
      )
    },

    createFolder: (name) => {
      const created = repository.createFolder(name)
      get().refresh()
      return created.ok ? created.value.id : null
    },

    renameFolder: (id, name) => {
      repository.renameFolder(id, name)
      get().refresh()
    },

    removeFolder: (id, withStories) => {
      const currentId = get().meta?.id
      const deleted = repository.deleteFolder(id, withStories)
      // La story ouverte faisait partie des stories supprimées : on en ouvre une autre.
      if (deleted.ok && currentId && deleted.value.includes(currentId)) openMostRecent(currentId)
      else get().refresh()
    },

    moveStory: (storyId, folderId) => {
      repository.moveStory(storyId, folderId)
      get().refresh()
    },

    isDirty: () => {
      const { meta, lastSavedKey, shared } = get()
      // Pendant l'aperçu d'une story partagée, le diagramme n'est pas celui de `meta`.
      if (shared) return false
      return meta !== null && contentKey(currentDocument(meta)) !== lastSavedKey
    },

    markPending: () => {
      if (get().status !== 'pending') set({ status: 'pending' })
    },

    saveNow: () => {
      const { meta, shared } = get()
      if (!meta || shared) return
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
      const folderId = get().stories.find((story) => story.id === doc.id)?.folderId
      const entry: StoryEntry = {
        id: doc.id,
        title: doc.title,
        updatedAt: doc.updatedAt,
        ...(folderId ? { folderId } : {}),
        ...(doc.characteristics ? { characteristics: doc.characteristics } : {}),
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
