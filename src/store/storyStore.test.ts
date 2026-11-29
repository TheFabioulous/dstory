import { beforeEach, describe, expect, it } from 'vitest'
import { emptyDocument, type DstoryDocument } from '../persistence/document'
import { serializeStory } from '../persistence/storyFile'
import { createStoryRepository, type StoryRepository } from '../persistence/storyRepository'
import { MemoryStorage } from '../test/memoryStorage'
import { useDiagramStore } from './diagramStore'
import { setStoryDownloader, setStoryRepository, useStoryStore } from './storyStore'

const story = () => useStoryStore.getState()
const diagram = () => useDiagramStore.getState()

describe('storyStore', () => {
  let storage: MemoryStorage
  let repo: StoryRepository

  beforeEach(() => {
    storage = new MemoryStorage()
    repo = createStoryRepository(storage)
    setStoryRepository(repo)
    useStoryStore.setState({ meta: null, stories: [], status: 'saved', error: null, loadToken: 0 })
    diagram().reset()
  })

  it('init crée une story quand il n’y en a aucune', () => {
    story().init()
    expect(story().meta?.title).toBe('Sans titre')
    expect(repo.listStories()).toHaveLength(1)
    expect(repo.getCurrentId()).toBe(story().meta?.id)
  })

  it('init rouvre la story courante, sinon la plus récente lisible', () => {
    const older = emptyDocument('Ancienne', new Date('2026-11-01T00:00:00.000Z'))
    const newer = emptyDocument('Récente', new Date('2026-11-20T00:00:00.000Z'))
    repo.saveStory(older)
    repo.saveStory(newer)
    repo.setCurrentId(older.id)
    story().init()
    expect(story().meta?.id).toBe(older.id)

    storage.setItem(`dstory:story:${older.id}`, '{')
    story().init()
    expect(story().meta?.id).toBe(newer.id)
  })

  it('enregistre le diagramme courant et détecte les changements', () => {
    story().init()
    expect(story().isDirty()).toBe(false)
    diagram().addElement('actor', 'person', { x: 1, y: 2 })
    expect(story().isDirty()).toBe(true)
    story().saveNow()
    expect(story().isDirty()).toBe(false)
    const saved = repo.loadStory(story().meta!.id)
    expect(saved.ok && saved.value.actors).toHaveLength(1)
  })

  it('open enregistre la story courante puis charge l’autre avec un historique vide', () => {
    story().init()
    const firstId = story().meta!.id
    diagram().addElement('actor', 'person', { x: 0, y: 0 })
    story().create()
    expect(diagram().nodes).toEqual([])
    expect(story().open(firstId)).toBe(true)
    expect(diagram().nodes).toHaveLength(1)
    expect(diagram().history.past).toEqual([])
    expect(story().loadToken).toBe(3)
  })

  it('open refuse une story illisible', () => {
    story().init()
    const broken = emptyDocument('Cassée')
    repo.saveStory(broken)
    storage.setItem(`dstory:story:${broken.id}`, '{')
    expect(story().open(broken.id)).toBe(false)
    story().refresh()
    expect(story().stories.find((s) => s.id === broken.id)?.error).toContain('illisible')
  })

  it('renomme la story courante (vide → « Sans titre ») et une autre', () => {
    story().init()
    const currentId = story().meta!.id
    story().rename(currentId, 'Commande')
    expect(story().meta?.title).toBe('Commande')
    story().rename(currentId, '   ')
    expect(story().meta?.title).toBe('Sans titre')

    const other = emptyDocument('Autre')
    repo.saveStory(other)
    story().rename(other.id, 'Livraison')
    const reloaded = repo.loadStory(other.id)
    expect(reloaded.ok && reloaded.value.title).toBe('Livraison')
  })

  it('supprimer la story courante ouvre la plus récente, ou en crée une', () => {
    story().init()
    const only = story().meta!.id
    story().remove(only)
    expect(story().meta?.id).not.toBe(only)
    expect(repo.listStories()).toHaveLength(1)
  })

  it('signale un échec d’enregistrement', () => {
    story().init()
    diagram().addElement('actor', 'person', { x: 0, y: 0 })
    storage.failWrites = true
    story().saveNow()
    expect(story().status).toBe('error')
    expect(story().error).toContain('plein')
  })

  it('répare une story acteur → acteur à l’ouverture, la réenregistre et prévient', () => {
    const legacy = emptyDocument('Ancienne')
    legacy.actors.push(
      { id: 'p', icon: 'person', label: 'Personne', x: 0, y: 0 },
      { id: 'g', icon: 'group', label: 'Groupe', x: 200, y: 0 },
    )
    legacy.activities.push({ id: 'x', from: 'p', to: 'g', number: 1, label: 'parle' })
    // Écrit directement, comme une story créée avant la règle.
    storage.setItem(`dstory:story:${legacy.id}`, JSON.stringify(legacy))
    storage.setItem(
      'dstory:index',
      JSON.stringify([{ id: legacy.id, title: 'Ancienne', updatedAt: legacy.updatedAt }]),
    )
    storage.setItem('dstory:current', legacy.id)

    story().init()
    expect(story().meta?.id).toBe(legacy.id)
    expect(diagram().edges).toEqual([])
    expect(story().notice?.message).toContain('1 liaison acteur → acteur retirée')
    expect(story().notice?.title).toBe('Story corrigée')
    const stored = JSON.parse(storage.getItem(`dstory:story:${legacy.id}`)!)
    expect(stored.activities).toEqual([])
    story().clearNotice()
    expect(story().notice).toBeNull()
  })

  describe('export / import', () => {
    const fileOf = (doc: DstoryDocument) =>
      new File([serializeStory(doc)], 'story.dstory.json', { type: 'application/json' })

    it('exporte le contenu à jour de la story courante', () => {
      const downloaded: DstoryDocument[] = []
      setStoryDownloader((doc) => downloaded.push(doc))
      story().init()
      diagram().addElement('actor', 'person', { x: 1, y: 2 }) // pas encore enregistré
      expect(story().exportStory(story().meta!.id).ok).toBe(true)
      expect(downloaded).toHaveLength(1)
      expect(downloaded[0].actors).toHaveLength(1)
    })

    it('importe un nouveau fichier et l’ouvre', async () => {
      story().init()
      const incoming = emptyDocument('Reçue')
      incoming.workObjects.push({ id: 'd', icon: 'document', label: 'Doc', x: 0, y: 0 })
      expect(await story().importFile(fileOf(incoming))).toEqual({ status: 'imported' })
      expect(story().meta?.id).toBe(incoming.id)
      expect(diagram().nodes).toHaveLength(1)
      expect(repo.listStories().map((s) => s.title)).toContain('Reçue')
    })

    it('signale un conflit sans rien écrire, puis remplace ou garde les deux', async () => {
      story().init()
      const local = story().meta!
      const incoming = { ...emptyDocument('Version collègue'), id: local.id }
      incoming.actors.push({ id: 'p', icon: 'person', label: 'Personne', x: 0, y: 0 })

      const result = await story().importFile(fileOf(incoming))
      expect(result.status).toBe('conflict')
      expect(result.status === 'conflict' && result.existingTitle).toBe(local.title)
      expect(repo.listStories()).toHaveLength(1)
      const untouched = repo.loadStory(local.id)
      expect(untouched.ok && untouched.value.actors).toEqual([])

      story().importAsCopy(incoming, [])
      expect(repo.listStories().map((s) => s.title)).toContain('Version collègue (importée)')
      expect(story().meta?.id).not.toBe(local.id)

      story().importReplace(incoming, [])
      expect(story().meta?.id).toBe(local.id)
      const replaced = repo.loadStory(local.id)
      expect(replaced.ok && replaced.value.title).toBe('Version collègue')
      expect(repo.listStories()).toHaveLength(2)
    })

    it('renvoie une erreur lisible pour un fichier invalide', async () => {
      const bad = new File(['{'], 'x.json')
      expect(await story().importFile(bad)).toEqual({
        status: 'error',
        error: 'Fichier illisible : JSON invalide.',
      })
    })
  })

  describe('dossiers', () => {
    it('crée une story ou importe un fichier directement dans un dossier', async () => {
      story().init()
      const folderId = story().createFolder('Commandes')!
      story().create(folderId)
      expect(story().stories.find((s) => s.id === story().meta?.id)?.folderId).toBe(folderId)
      const doc = emptyDocument('Importée')
      await story().importFile(new File([serializeStory(doc)], 'x.dstory.json'), folderId)
      expect(story().stories.find((s) => s.id === doc.id)?.folderId).toBe(folderId)
    })

    it('garde le dossier après un enregistrement automatique', () => {
      story().init()
      const folderId = story().createFolder('Commandes')!
      story().moveStory(story().meta!.id, folderId)
      diagram().addElement('actor', 'person', { x: 0, y: 0 })
      story().saveNow()
      expect(story().stories.find((s) => s.id === story().meta?.id)?.folderId).toBe(folderId)
    })

    it('supprimer un dossier avec ses stories rouvre une autre story si la courante en faisait partie', () => {
      story().init()
      const kept = story().meta!.id
      const folderId = story().createFolder('Jeter')!
      story().create(folderId)
      const inFolder = story().meta!.id
      story().removeFolder(folderId, true)
      expect(story().meta?.id).toBe(kept)
      expect(story().stories.map((s) => s.id)).not.toContain(inFolder)
      expect(story().folders).toEqual([])
    })
  })
})
