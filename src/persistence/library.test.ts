import { beforeEach, describe, expect, it } from 'vitest'
import { MemoryStorage } from '../test/memoryStorage'
import { emptyDocument } from './document'
import { buildLibrary, needsBackupReminder, parseLibrary } from './library'
import { createStoryRepository } from './storyRepository'

const story = (title: string, iso: string) => emptyDocument(title, new Date(iso))

describe('sauvegarde de bibliothèque', () => {
  it('relit une sauvegarde, écarte les stories illisibles et les dossiers inconnus', () => {
    const a = story('A', '2026-11-01T00:00:00.000Z')
    const raw = JSON.parse(
      JSON.stringify({
        ...buildLibrary([{ document: a, folderId: 'f1' }], [{ id: 'f1', name: 'Dossier' }]),
        stories: [
          { document: a, folderId: 'f1' },
          { document: { format: 'autre' } },
          { document: a, folderId: 'inconnu' },
        ],
      }),
    )
    const parsed = parseLibrary(raw)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.skipped).toBe(1)
    expect(parsed.library.stories.map((s) => s.folderId)).toEqual(['f1', undefined])
  })

  it('refuse ce qui n’est pas une sauvegarde, et une version inconnue', () => {
    expect(parseLibrary({ format: 'dstory' })).toEqual({
      ok: false,
      error: 'Ce fichier n’est pas une sauvegarde de bibliothèque DStory valide.',
    })
    expect(parseLibrary({ ...buildLibrary([], []), version: 9 })).toEqual({
      ok: false,
      error: 'Version de sauvegarde non supportée (9).',
    })
  })

  describe('rappel', () => {
    const now = new Date('2026-12-20T00:00:00.000Z')
    const base = { firstUse: '2026-12-01T00:00:00.000Z', snoozedUntil: null, now }

    it('rappelle après 7 jours si des stories ont changé depuis', () => {
      const changed = ['2026-12-05T00:00:00.000Z']
      expect(needsBackupReminder({ ...base, storiesUpdatedAt: changed, lastBackup: null })).toBe(
        true,
      )
      expect(
        needsBackupReminder({
          ...base,
          storiesUpdatedAt: changed,
          lastBackup: '2026-12-06T00:00:00.000Z',
        }),
      ).toBe(false)
    })

    it('ne rappelle pas avant 7 jours, ni pendant un report', () => {
      expect(
        needsBackupReminder({
          ...base,
          storiesUpdatedAt: ['2026-12-19T00:00:00.000Z'],
          lastBackup: '2026-12-15T00:00:00.000Z',
        }),
      ).toBe(false)
      expect(
        needsBackupReminder({
          ...base,
          storiesUpdatedAt: ['2026-12-19T00:00:00.000Z'],
          lastBackup: null,
          snoozedUntil: '2026-12-25T00:00:00.000Z',
        }),
      ).toBe(false)
    })
  })

  describe('dépôt', () => {
    let repo: ReturnType<typeof createStoryRepository>

    beforeEach(() => {
      repo = createStoryRepository(new MemoryStorage())
    })

    it('exporte toutes les stories avec leurs dossiers', () => {
      const folder = repo.createFolder('Commandes')
      if (!folder.ok) throw new Error()
      repo.saveStory(story('A', '2026-11-01T00:00:00.000Z'), folder.value.id)
      repo.saveStory(story('B', '2026-11-02T00:00:00.000Z'))
      const exported = repo.exportLibrary()
      if (!exported.ok) throw new Error()
      expect(exported.value.library.folders).toEqual([folder.value])
      expect(exported.value.library.stories.map((s) => [s.document.title, s.folderId])).toEqual([
        ['A', folder.value.id],
        ['B', undefined],
      ])
    })

    it('fusionne : ajoute ce qui manque, garde la version la plus récente, ne supprime rien', () => {
      const older = story('Commande', '2026-11-01T00:00:00.000Z')
      const local = story('Locale', '2026-11-03T00:00:00.000Z')
      repo.saveStory(older)
      repo.saveStory(local)
      const newer = { ...older, title: 'Commande v2', updatedAt: '2026-11-10T00:00:00.000Z' }
      const stale = { ...local, title: 'Ancienne', updatedAt: '2026-10-01T00:00:00.000Z' }
      const extra = story('Nouvelle', '2026-11-05T00:00:00.000Z')
      const result = repo.importLibrary(
        buildLibrary(
          [{ document: newer }, { document: stale }, { document: extra, folderId: 'f' }],
          [{ id: 'f', name: 'Sauvée' }],
        ),
      )
      expect(result).toEqual({
        ok: true,
        value: { added: 1, updated: 1, unchanged: 1, foldersAdded: 1 },
      })
      const titles = repo
        .listStories()
        .map((s) => s.title)
        .sort()
      expect(titles).toEqual(['Commande v2', 'Locale', 'Nouvelle'])
      expect(repo.listStories().find((s) => s.id === extra.id)?.folderId).toBe('f')
    })

    it('retient les dates de première utilisation, de sauvegarde et de report', () => {
      repo.markFirstUse(new Date('2026-12-01T00:00:00.000Z'))
      repo.markFirstUse(new Date('2026-12-09T00:00:00.000Z'))
      repo.snoozeBackup(new Date('2026-12-10T00:00:00.000Z'))
      repo.setLastBackup(new Date('2026-12-02T00:00:00.000Z'))
      expect(repo.getBackupInfo()).toEqual({
        firstUse: '2026-12-01T00:00:00.000Z',
        lastBackup: '2026-12-02T00:00:00.000Z',
        snoozedUntil: null,
      })
    })
  })
})
