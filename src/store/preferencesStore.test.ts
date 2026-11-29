import { describe, expect, it } from 'vitest'
import { usePreferencesStore } from './preferencesStore'

describe('préférences', () => {
  it('bascule la grille magnétique et la retient dans le navigateur', () => {
    const before = usePreferencesStore.getState().snapToGrid
    usePreferencesStore.getState().toggleSnapToGrid()
    expect(usePreferencesStore.getState().snapToGrid).toBe(!before)
    expect(localStorage.getItem('dstory:snap-grid')).toBe(String(!before))
    usePreferencesStore.getState().toggleSnapToGrid()
  })
})
