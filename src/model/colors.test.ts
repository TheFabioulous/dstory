import { describe, expect, it } from 'vitest'
import { isColorKey, nearestColor } from './colors'

describe('couleurs', () => {
  it.each([
    ['#ff0000', 'red'],
    ['#e92323ff', 'red'],
    ['#1d4ed8', 'blue'],
    ['#22c55e', 'green'],
    ['#f59e0b', 'amber'],
    ['#8b5cf6', 'violet'],
  ])('ramène %s à la couleur la plus proche', (value, expected) => {
    expect(nearestColor(value)).toBe(expected)
  })

  it.each(['black', '#000', '#ffffff', 'white', '', null, 'pas une couleur', '#12'])(
    'garde la couleur par défaut pour %s',
    (value) => {
      expect(nearestColor(value)).toBeNull()
    },
  )

  it('reconnaît les clés de la palette', () => {
    expect(isColorKey('teal')).toBe(true)
    expect(isColorKey('fuchsia')).toBe(false)
  })
})
