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

  describe('dossiers', () => {
    it('crée, trie par nom, renomme', () => {
      const b = repo.createFolder('Logistique')
      repo.createFolder('Commandes')
      expect(repo.listFolders().map((f) => f.name)).toEqual(['Commandes', 'Logistique'])
      if (b.ok) repo.renameFolder(b.value.id, '  Achats ')
      expect(repo.listFolders().map((f) => f.name)).toEqual(['Achats', 'Commandes'])
    })

    it('range une nouvelle story, garde le dossier au réenregistrement et à la duplication', () => {
      const folder = repo.createFolder('Commandes')
      if (!folder.ok) throw new Error()
      const story = doc('A', '2026-11-01T00:00:00.000Z')
      repo.saveStory(story, folder.value.id)
      repo.saveStory({ ...story, title: 'A2' })
      expect(repo.listStories()[0].folderId).toBe(folder.value.id)
      const copy = repo.duplicateStory(story.id)
      expect(repo.listStories().find((s) => copy.ok && s.id === copy.value.id)?.folderId).toBe(
        folder.value.id,
      )
    })

    it('déplace une story vers un dossier puis hors dossier ; refuse un dossier inconnu', () => {
      const folder = repo.createFolder('Commandes')
      if (!folder.ok) throw new Error()
      const story = doc('A', '2026-11-01T00:00:00.000Z')
      repo.saveStory(story)
      repo.moveStory(story.id, folder.value.id)
      expect(repo.listStories()[0].folderId).toBe(folder.value.id)
      repo.moveStory(story.id, null)
      expect(repo.listStories()[0]).not.toHaveProperty('folderId')
      expect(repo.moveStory(story.id, 'inconnu').ok).toBe(false)
    })

    it('supprime un dossier en gardant ses stories, ou avec elles', () => {
      const keep = repo.createFolder('Garder')
      const drop = repo.createFolder('Jeter')
      if (!keep.ok || !drop.ok) throw new Error()
      const a = doc('A', '2026-11-01T00:00:00.000Z')
      const b = doc('B', '2026-11-02T00:00:00.000Z')
      repo.saveStory(a, keep.value.id)
      repo.saveStory(b, drop.value.id)
      repo.deleteFolder(keep.value.id, false)
      expect(repo.listStories().find((s) => s.id === a.id)).not.toHaveProperty('folderId')
      expect(repo.deleteFolder(drop.value.id, true)).toEqual({ ok: true, value: [b.id] })
      expect(repo.listStories().map((s) => s.id)).toEqual([a.id])
      expect(repo.listFolders()).toEqual([])
    })
  })
})
