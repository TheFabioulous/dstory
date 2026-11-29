import { beforeEach, describe, expect, it } from 'vitest'
import { emptyDocument } from '../persistence/document'
import { createStoryRepository, type StoryRepository } from '../persistence/storyRepository'
import { MemoryStorage } from '../test/memoryStorage'
import { useDiagramStore } from './diagramStore'
import { setStoryRepository, useStoryStore } from './storyStore'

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
    diagram().addElement('person', { x: 1, y: 2 })
    expect(story().isDirty()).toBe(true)
    story().saveNow()
    expect(story().isDirty()).toBe(false)
    const saved = repo.loadStory(story().meta!.id)
    expect(saved.ok && saved.value.actors).toHaveLength(1)
  })

  it('open enregistre la story courante puis charge l’autre avec un historique vide', () => {
    story().init()
    const firstId = story().meta!.id
    diagram().addElement('person', { x: 0, y: 0 })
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
    diagram().addElement('person', { x: 0, y: 0 })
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
    expect(story().notice).toContain('1 liaison acteur → acteur retirée')
    const stored = JSON.parse(storage.getItem(`dstory:story:${legacy.id}`)!)
    expect(stored.activities).toEqual([])
    story().clearNotice()
    expect(story().notice).toBeNull()
  })
})
