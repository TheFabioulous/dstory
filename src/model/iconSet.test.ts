import { describe, expect, it } from 'vitest'
import { hasIcon, normalizeIconSet, toggleIcon, withUsedIcons } from './iconSet'

describe('jeu d’icônes', () => {
  const set = { actors: ['person' as const], workObjects: ['document' as const] }

  it('ajoute et retire une icône pour un type sans toucher à l’autre', () => {
    const both = toggleIcon(toggleIcon(set, 'actor', 'book', true), 'workObject', 'book', true)
    expect(hasIcon(both, 'actor', 'book') && hasIcon(both, 'workObject', 'book')).toBe(true)
    const objectOnly = toggleIcon(both, 'actor', 'book', false)
    expect(objectOnly).toEqual({ actors: ['person'], workObjects: ['document', 'book'] })
  })

  it('complète chaque liste avec les icônes utilisées pour ce type', () => {
    expect(withUsedIcons(set, [{ kind: 'actor', icon: 'document' }])).toEqual({
      actors: ['person', 'document'],
      workObjects: ['document'],
    })
  })

  it('dédoublonne chaque liste et retire les icônes de repli', () => {
    expect(
      normalizeIconSet({ actors: ['person', 'person', 'otherActor'], workObjects: ['person'] }),
    ).toEqual({ actors: ['person'], workObjects: ['person'] })
  })
})
