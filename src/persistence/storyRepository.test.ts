import { beforeEach, describe, expect, it } from 'vitest'
import { MemoryStorage } from '../test/memoryStorage'
import { emptyDocument } from './document'
import { createStoryRepository } from './storyRepository'

describe('storyRepository', () => {
  let storage: MemoryStorage
  let repo: ReturnType<typeof createStoryRepository>

  beforeEach(() => {
    storage = new MemoryStorage()
    repo = createStoryRepository(storage)
  })

  const doc = (title: string, iso: string) => emptyDocument(title, new Date(iso))

  it('enregistre, liste (plus récente d’abord) et recharge', () => {
    const old = doc('Ancienne', '2026-11-01T00:00:00.000Z')
    const recent = doc('Récente', '2026-11-20T00:00:00.000Z')
    repo.saveStory(old)
    repo.saveStory(recent)
    expect(repo.listStories().map((s) => s.title)).toEqual(['Récente', 'Ancienne'])
    expect(repo.loadStory(old.id)).toEqual({ ok: true, value: old, repairs: [] })
  })

  it('met à jour l’entrée d’index au réenregistrement', () => {
    const story = doc('A', '2026-11-01T00:00:00.000Z')
    repo.saveStory(story)
    repo.saveStory({ ...story, title: 'B' })
    expect(repo.listStories()).toEqual([{ id: story.id, title: 'B', updatedAt: story.updatedAt }])
  })

  it('supprime une story et la story courante', () => {
    const story = doc('A', '2026-11-01T00:00:00.000Z')
    repo.saveStory(story)
    repo.setCurrentId(story.id)
    repo.deleteStory(story.id)
    expect(repo.listStories()).toEqual([])
    expect(repo.getCurrentId()).toBeNull()
    expect(repo.loadStory(story.id)).toEqual({ ok: false, error: 'Story introuvable.' })
  })

  it('duplique sous un nouvel id', () => {
    const story = doc('A', '2026-11-01T00:00:00.000Z')
    repo.saveStory(story)
    const copy = repo.duplicateStory(story.id, new Date('2026-11-02T00:00:00.000Z'))
    expect(copy.ok && copy.value.title).toBe('Copie de A')
    expect(copy.ok && copy.value.id).not.toBe(story.id)
    expect(repo.listStories()).toHaveLength(2)
  })

  it('signale une story corrompue sans la toucher', () => {
    const story = doc('A', '2026-11-01T00:00:00.000Z')
    repo.saveStory(story)
    storage.setItem(`dstory:story:${story.id}`, '{')
    expect(repo.loadStory(story.id)).toEqual({
      ok: false,
      error: 'Story illisible : JSON invalide.',
    })
    expect(storage.getItem(`dstory:story:${story.id}`)).toBe('{')
    expect(repo.listStories()).toHaveLength(1)
  })

  it('renvoie une erreur lisible quand le stockage est plein', () => {
    storage.failWrites = true
    expect(repo.saveStory(doc('A', '2026-11-01T00:00:00.000Z'))).toEqual({
      ok: false,
      error: 'Espace de stockage du navigateur plein : impossible d’enregistrer la story.',
    })
  })
})
