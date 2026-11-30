import { beforeEach, describe, expect, it } from 'vitest'
import i18n, { currentLanguage } from '.'
import { iconLabel } from '../model/icons'
import { matchesIcon } from '../model/iconSet'
import { parseDocument } from '../persistence/document'
import { useDiagramStore } from '../store/diagramStore'
import { relativeTime } from '../stories/relativeTime'
import { en } from './locales/en'
import { fr } from './locales/fr'

/** Toutes les clés « a.b.c » d'un arbre de traductions. */
const keysOf = (tree: object, prefix = ''): string[] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : keysOf(value, `${prefix}${key}.`),
  )

describe('traductions', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('a exactement les mêmes clés en français et en anglais', () => {
    expect(keysOf(en).sort()).toEqual(keysOf(fr).sort())
  })

  it('traduit l’interface, les pluriels et les icônes en anglais', () => {
    expect(currentLanguage()).toBe('en')
    expect(i18n.t('toolbar.undo')).toBe('Undo')
    expect(i18n.t('stories.storyCount', { count: 3 })).toBe('3 stories')
    expect(iconLabel('person')).toBe('Person')
    expect(iconLabel('person', 'fr')).toBe('Personne')
  })

  it('donne aux nouveaux éléments un libellé dans la langue courante', () => {
    useDiagramStore.getState().reset()
    const id = useDiagramStore.getState().addElement('actor', 'person', { x: 0, y: 0 })
    const label = () =>
      useDiagramStore.getState().nodes.find((node) => node.id === id)?.data as { label: string }
    expect(label().label).toBe('Person')
    // Un libellé par défaut, même dans une autre langue, suit le changement d'icône.
    useDiagramStore.getState().setNodeText(id, 'Personne')
    useDiagramStore.getState().setElementIcon(id, 'book')
    expect(label().label).toBe('Book')
  })

  it('trouve une icône par son nom dans n’importe quelle langue', () => {
    expect(matchesIcon('book', 'book')).toBe(true)
    expect(matchesIcon('book', 'livre')).toBe(true)
  })

  it('traduit les messages d’erreur, y compris ceux de la validation', () => {
    expect(parseDocument(null)).toEqual({ ok: false, error: 'This is not a DStory document.' })
    const invalid = parseDocument({ format: 'dstory', version: 1 })
    expect(invalid.ok).toBe(false)
    expect(!invalid.ok && invalid.error).toMatch(/^Invalid document/)
  })

  it('formate les dates relatives dans la langue courante', () => {
    const now = new Date('2026-11-30T12:00:00Z')
    expect(relativeTime('2026-11-30T11:55:00Z', now)).toBe('5 minutes ago')
    expect(relativeTime('2026-11-30T12:00:00Z', now)).toBe('just now')
  })
})
