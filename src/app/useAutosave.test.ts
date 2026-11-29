import { NodeChangeset } from '@xyflow/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DiagramNode } from '../model/types'
import { createStoryRepository } from '../persistence/storyRepository'
import { useDiagramStore } from '../store/diagramStore'
import { setStoryRepository, useStoryStore } from '../store/storyStore'
import { MemoryStorage } from '../test/memoryStorage'
import { startAutosave } from './useAutosave'

const diagram = () => useDiagramStore.getState()
const story = () => useStoryStore.getState()

describe('autosave', () => {
  let storage: MemoryStorage
  let stop: () => void
  /** Nombre d'écritures de la story courante dans le stockage. */
  const writes = () =>
    vi.mocked(storage.setItem).mock.calls.filter(([key]) => key.startsWith('dstory:story:')).length

  beforeEach(() => {
    vi.useFakeTimers()
    storage = new MemoryStorage()
    setStoryRepository(createStoryRepository(storage))
    diagram().reset()
    story().init()
    vi.spyOn(storage, 'setItem')
    stop = startAutosave(500)
  })

  afterEach(() => {
    stop()
    vi.useRealTimers()
  })

  it('passe en attente puis enregistre après le délai', () => {
    diagram().addElement('actor', 'person', { x: 0, y: 0 })
    expect(story().status).toBe('pending')
    vi.advanceTimersByTime(499)
    expect(writes()).toBe(0)
    vi.advanceTimersByTime(1)
    expect(writes()).toBe(1)
    expect(story().status).toBe('saved')
  })

  it('regroupe des modifications rapprochées', () => {
    diagram().addElement('actor', 'person', { x: 0, y: 0 })
    vi.advanceTimersByTime(300)
    diagram().addElement('workObject', 'document', { x: 100, y: 0 })
    vi.advanceTimersByTime(500)
    expect(writes()).toBe(1)
  })

  it('n’enregistre pas un simple changement de sélection', () => {
    const id = diagram().addElement('actor', 'person', { x: 0, y: 0 })
    vi.advanceTimersByTime(500)
    diagram().onNodesChange(
      new NodeChangeset<DiagramNode>([{ id, type: 'select', selected: true }]),
    )
    vi.advanceTimersByTime(1000)
    expect(writes()).toBe(1)
    expect(story().status).toBe('saved')
  })

  it('n’enregistre pas pendant un drag', () => {
    const id = diagram().addElement('actor', 'person', { x: 0, y: 0 })
    vi.advanceTimersByTime(500)
    diagram().beginDrag()
    diagram().onNodesChange(
      new NodeChangeset<DiagramNode>([
        { id, type: 'position', position: { x: 50, y: 0 }, dragging: true },
      ]),
    )
    vi.advanceTimersByTime(1000)
    expect(writes()).toBe(1)
    diagram().endDrag()
    vi.advanceTimersByTime(500)
    expect(writes()).toBe(2)
  })

  it('enregistre un changement de titre', () => {
    story().rename(story().meta!.id, 'Commande')
    vi.advanceTimersByTime(500)
    expect(writes()).toBe(1)
  })
})
